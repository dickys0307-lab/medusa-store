import { createHash } from "node:crypto"

import { z } from "@medusajs/framework/zod"

export const DEFAULT_COURIERS = ["jne", "jnt", "sicepat"]

export const DEFAULT_ORIGIN_CITY_ID = "46722"

export const MAX_SHIPPING_WEIGHT_GRAMS = 30000

const DEFAULT_TIMEOUT_MS = 10000
const MAX_TIMEOUT_MS = 60000

export type RajaOngkirLocationType = "city" | "district"

export type RajaOngkirErrorKind =
  | "config"
  | "validation"
  | "request"
  | "timeout"
  | "upstream"
  | "invalid_response"
  | "unsupported"

export class RajaOngkirError extends Error {
  readonly kind: RajaOngkirErrorKind
  readonly status?: number

  constructor(kind: RajaOngkirErrorKind, message: string, status?: number) {
    super(message)
    this.name = "RajaOngkirError"
    this.kind = kind
    this.status = status
  }
}

export interface RajaOngkirProvince {
  province_id: string
  province: string
}

export interface RajaOngkirCity {
  city_id: string
  province_id: string
  province: string
  city_name: string
  type: string
  postal_code: string
}

export interface RajaOngkirDistrict {
  district_id: string
  city_id: string
  district_name: string
  postal_code: string
}

export interface ShippingQuote {
  courier: string
  courierName: string
  service: string
  serviceDescription: string
  etd: string
  price: number
  note: string
}

export interface CourierQuoteError {
  courier: string
  code: string
  message: string
}

export interface CalculateShippingCostInput {
  origin: string
  destination: string
  weight: number
  courier: string | string[]
  originType?: RajaOngkirLocationType
  destinationType?: RajaOngkirLocationType
}

export interface CalculateShippingCostResult {
  origin: string
  destination: string
  weight: number
  couriers: string[]
  quotes: ShippingQuote[]
  errors: CourierQuoteError[]
}

interface RajaOngkirConfig {
  apiKey: string
  baseUrl: string
  timeoutMs: number
}

interface RajaOngkirRequest {
  method: "GET" | "POST"
  path: string
  query?: Record<string, string>
  form?: Record<string, string>
  attempts?: number
}

interface NormalizedPayload {
  results?: unknown
  data?: unknown
  meta?: Record<string, unknown>
}

interface KomerceDestination {
  id: string
  label: string
  province: string
  city: string
  district: string
  subdistrict: string
  postalCode: string
}

interface CachedEntry<T> {
  value: T
  expiresAt: number
}

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024
const CACHE_TTL_MS = 6 * 60 * 60 * 1000
const CACHE_MAX_ENTRIES = 100
const TRACKING_CACHE_TTL_MS = 5 * 60 * 1000

const locationCache = new Map<string, CachedEntry<unknown>>()
const trackingCache = new Map<string, CachedEntry<unknown>>()

const idSchema = z.string().regex(/^\d{1,10}$/, "ID harus berupa angka.")
const courierSchema = z.string().regex(/^[a-z0-9-]{2,24}$/, "Kode kurir tidak valid.")
const locationTypeSchema = z.enum(["city", "district"])

export const normalizeNumericId = (value: unknown): string | undefined => {
  if (typeof value !== "string" && typeof value !== "number") {
    return undefined
  }

  const normalized = String(value).trim()
  return idSchema.safeParse(normalized).success ? normalized : undefined
}

const readEnv = (key: string): string | undefined => {
  const value = process.env[key]
  if (typeof value !== "string") {
    return undefined
  }

  const normalized = value
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^(['"])([\s\S]*)\1$/, "$2")
    .trim()

  return normalized.length > 0 ? normalized : undefined
}

const isLoopbackHost = (hostname: string): boolean =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1"

const parseBaseUrl = (value: string): string => {
  let url: URL

  try {
    url = new URL(value)
  } catch {
    throw new RajaOngkirError("config", "RAJAONGKIR_BASE_URL tidak valid.")
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new RajaOngkirError("config", "RAJAONGKIR_BASE_URL harus menggunakan http atau https.")
  }

  if (url.username || url.password) {
    throw new RajaOngkirError("config", "RAJAONGKIR_BASE_URL tidak boleh memuat kredensial.")
  }

  if (
    process.env.NODE_ENV === "production" &&
    url.protocol === "http:" &&
    !isLoopbackHost(url.hostname)
  ) {
    throw new RajaOngkirError("config", "RAJAONGKIR_BASE_URL harus menggunakan https di production.")
  }

  url.search = ""
  url.hash = ""

  return url.toString().replace(/\/+$/, "")
}

const getConfig = (): RajaOngkirConfig => {
  const apiKey = readEnv("RAJAONGKIR_API_KEY")
  const rawBaseUrl = readEnv("RAJAONGKIR_BASE_URL")

  if (!apiKey) {
    throw new RajaOngkirError("config", "RAJAONGKIR_API_KEY belum dikonfigurasi.")
  }

  if (!rawBaseUrl) {
    throw new RajaOngkirError("config", "RAJAONGKIR_BASE_URL belum dikonfigurasi.")
  }

  const configuredTimeout = Number(readEnv("RAJAONGKIR_TIMEOUT_MS") ?? String(DEFAULT_TIMEOUT_MS))
  const timeoutMs =
    Number.isFinite(configuredTimeout) && configuredTimeout >= 1000 && configuredTimeout <= MAX_TIMEOUT_MS
      ? configuredTimeout
      : DEFAULT_TIMEOUT_MS

  return {
    apiKey,
    baseUrl: parseBaseUrl(rawBaseUrl),
    timeoutMs,
  }
}

export const isRajaOngkirKomerce = (): boolean => {
  const { baseUrl } = getConfig()
  return baseUrl.includes("rajaongkir.komerce.id") || baseUrl.endsWith("/api/v1")
}

export const isRajaOngkirStarter = (): boolean =>
  !isRajaOngkirKomerce() && getConfig().baseUrl.includes("/starter")

const sanitizeMessage = (message: string, apiKey: string): string =>
  message
    .split(apiKey)
    .join("[REDACTED]")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 250)

const readLimitedBody = async (response: Response): Promise<string> => {
  const declaredLength = Number(response.headers.get("content-length") ?? "0")

  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
    throw new RajaOngkirError(
      "invalid_response",
      "Respons RajaOngkir melebihi batas ukuran yang diizinkan.",
      response.status
    )
  }

  if (!response.body) {
    return ""
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let received = 0
  let text = ""

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }

      received += value.byteLength
      if (received > MAX_RESPONSE_BYTES) {
        await reader.cancel()
        throw new RajaOngkirError(
          "invalid_response",
          "Respons RajaOngkir melebihi batas ukuran yang diizinkan.",
          response.status
        )
      }

      text += decoder.decode(value, { stream: true })
    }

    text += decoder.decode()

    return text
  } finally {
    reader.releaseLock()
  }
}

const logOutboundRequest = (
  input: RajaOngkirRequest,
  url: URL,
  timeoutMs: number,
  attempt: number,
  attempts: number
): void => {
  console.info("[rajaongkir] outbound request", {
    attempt,
    attempts,
    method: input.method,
    path: input.path,
    url: url.toString(),
    timeout_ms: timeoutMs,
    ...(input.form ? { payload: input.form } : {}),
    ...(input.query ? { query: input.query } : {}),
  })
}

const fetchAndRead = async (
  url: URL,
  input: RajaOngkirRequest,
  apiKey: string,
  timeoutMs: number
): Promise<{ response: Response; rawBody: string }> => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const isPost = input.method === "POST"

  try {
    const response = await fetch(url, {
      method: input.method,
      headers: {
        accept: "application/json",
        key: apiKey,
        ...(isPost ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      },
      ...(isPost ? { body: new URLSearchParams(input.form ?? {}).toString() } : {}),
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
    })

    const rawBody = await readLimitedBody(response)

    return { response, rawBody }
  } catch (error: unknown) {
    const errorName = (error as { name?: string } | null)?.name
    if (
      controller.signal.aborted ||
      errorName === "TimeoutError" ||
      errorName === "AbortError"
    ) {
      throw new RajaOngkirError(
        "timeout",
        `Permintaan ke RajaOngkir melewati batas waktu (${timeoutMs} ms).`
      )
    }

    if (error instanceof RajaOngkirError) {
      throw error
    }

    throw new RajaOngkirError("request", "Tidak dapat terhubung ke layanan RajaOngkir.")
  } finally {
    clearTimeout(timer)
  }
}

const requestRajaOngkir = async <T>(input: RajaOngkirRequest): Promise<T> => {
  const { apiKey, baseUrl, timeoutMs } = getConfig()
  const url = new URL(`${baseUrl}${input.path}`)

  for (const [key, value] of Object.entries(input.query ?? {})) {
    url.searchParams.set(key, value)
  }

  const attempts = Math.max(1, Math.min(input.attempts ?? 2, 3))

  for (let attempt = 1; ; attempt += 1) {
    logOutboundRequest(input, url, timeoutMs, attempt, attempts)

    try {
      const { response, rawBody } = await fetchAndRead(url, input, apiKey, timeoutMs)
      let parsed: Record<string, unknown> | undefined

      try {
        const candidate: unknown = JSON.parse(rawBody)
        if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
          parsed = candidate as Record<string, unknown>
        }
      } catch {
        if (!response.ok) {
          throw new RajaOngkirError(
            "upstream",
            `RajaOngkir mengembalikan status ${response.status}.`,
            response.status
          )
        }

        throw new RajaOngkirError(
          "invalid_response",
          "RajaOngkir memberikan respons yang tidak dapat dibaca.",
          response.status
        )
      }

      const envelope = parsed?.rajaongkir as
        | { status?: { code?: unknown; description?: unknown } }
        | undefined
      const meta = parsed?.meta as
        | { code?: unknown; status?: unknown; message?: unknown }
        | undefined
      const komerce = isRajaOngkirKomerce()
      const metaCode = typeof meta?.code === "number" ? meta.code : undefined
      const statusCode = komerce
        ? (metaCode ?? response.status)
        : typeof envelope?.status?.code === "number"
          ? envelope.status.code
          : response.status

      if (!response.ok || statusCode >= 400 || (komerce && meta?.status === "error")) {
        const upstreamDescription = komerce
          ? typeof meta?.message === "string"
            ? meta.message
            : `RajaOngkir mengembalikan status ${response.status}.`
          : typeof envelope?.status?.description === "string"
            ? envelope.status.description
            : typeof parsed?.detail === "string"
              ? parsed.detail
              : typeof parsed?.title === "string"
                ? parsed.title
                : `RajaOngkir mengembalikan status ${response.status}.`

        throw new RajaOngkirError(
          "upstream",
          sanitizeMessage(upstreamDescription, apiKey),
          response.status
        )
      }

      if (komerce) {
        if (!parsed || meta?.status !== "success" || !("data" in parsed)) {
          throw new RajaOngkirError(
            "invalid_response",
            "Format respons RajaOngkir tidak dikenali.",
            response.status
          )
        }

        return { data: parsed.data, meta: meta as Record<string, unknown> } as T
      }

      const payload = parsed?.rajaongkir
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new RajaOngkirError(
          "invalid_response",
          "Format respons RajaOngkir tidak dikenali.",
          response.status
        )
      }

      return payload as T
    } catch (error: unknown) {
      const retryable =
        error instanceof RajaOngkirError &&
        (error.kind === "timeout" ||
          error.kind === "request" ||
          (error.kind === "upstream" &&
            typeof error.status === "number" &&
            (error.status === 429 || error.status >= 500)))

      if (!retryable || attempt >= attempts) {
        throw error
      }

      console.warn("[rajaongkir] retrying request", {
        path: input.path,
        attempt,
        next_attempt: attempt + 1,
        reason: error.kind,
      })
    }
  }
}

const normalizeArray = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> => typeof item === "object" && item !== null
      )
    : []

const asString = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : ""

const payloadItems = (payload: NormalizedPayload): unknown => payload.results ?? payload.data

const cacheGet = <T>(key: string): T | undefined => {
  const entry = locationCache.get(key)
  if (!entry) {
    return undefined
  }

  if (entry.expiresAt <= Date.now()) {
    locationCache.delete(key)
    return undefined
  }

  locationCache.delete(key)
  locationCache.set(key, entry)

  return entry.value as T
}

const cacheNamespace = (): string => {
  const { apiKey, baseUrl } = getConfig()
  const fingerprint = createHash("sha256").update(apiKey).digest("hex").slice(0, 12)

  return `${baseUrl}:${fingerprint}`
}

const cacheSet = (key: string, value: unknown): void => {
  locationCache.delete(key)
  locationCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  })

  while (locationCache.size > CACHE_MAX_ENTRIES) {
    const oldest = locationCache.keys().next()
    if (oldest.done) {
      break
    }
    locationCache.delete(oldest.value)
  }
}

export const clearRajaOngkirCache = (): void => {
  locationCache.clear()
  trackingCache.clear()
}

export async function getProvinces(): Promise<RajaOngkirProvince[]> {
  const cacheKey = `provinces:${cacheNamespace()}`
  const cached = cacheGet<RajaOngkirProvince[]>(cacheKey)
  if (cached) {
    return cached
  }

  const komerce = isRajaOngkirKomerce()
  const payload = await requestRajaOngkir<NormalizedPayload>({
    method: "GET",
    path: komerce ? "/destination/province" : "/province",
    attempts: 2,
  })

  const provinces = normalizeArray(payloadItems(payload))
    .map((entry) => ({
      province_id: asString(komerce ? entry.id : entry.province_id),
      province: asString(komerce ? entry.name : entry.province),
    }))
    .filter((entry) => entry.province_id.length > 0 && entry.province.length > 0)

  cacheSet(cacheKey, provinces)

  return provinces
}

export async function getCities(provinceId?: string): Promise<RajaOngkirCity[]> {
  let validatedProvinceId: string | undefined

  if (provinceId !== undefined) {
    const parsed = idSchema.safeParse(String(provinceId).trim())
    if (!parsed.success) {
      throw new RajaOngkirError("validation", "ID provinsi tidak valid.")
    }
    validatedProvinceId = parsed.data
  }

  const cacheKey = `cities:${cacheNamespace()}:${validatedProvinceId ?? "all"}`
  const cached = cacheGet<RajaOngkirCity[]>(cacheKey)
  if (cached) {
    return cached
  }

  if (isRajaOngkirKomerce()) {
    const provinces = await getProvinces()
    const matched = validatedProvinceId
      ? provinces.filter((province) => province.province_id === validatedProvinceId)
      : provinces
    const targets = matched.length > 0
      ? matched
      : validatedProvinceId
        ? [{ province_id: validatedProvinceId, province: "" }]
        : []

    const payloads = await Promise.all(
      targets.map((province) =>
        requestRajaOngkir<NormalizedPayload>({
          method: "GET",
          path: `/destination/city/${province.province_id}`,
          attempts: 2,
        })
      )
    )

    const cities = payloads
      .flatMap((payload, index) =>
        normalizeArray(payloadItems(payload)).map((entry) => ({
          city_id: asString(entry.id),
          province_id: targets[index].province_id,
          province: targets[index].province,
          city_name: asString(entry.name),
          type: "",
          postal_code: "",
        }))
      )
      .filter((entry) => entry.city_id.length > 0 && entry.city_name.length > 0)

    cacheSet(cacheKey, cities)

    return cities
  }

  const payload = await requestRajaOngkir<NormalizedPayload>({
    method: "GET",
    path: "/city",
    ...(validatedProvinceId ? { query: { province: validatedProvinceId } } : {}),
    attempts: 2,
  })

  const cities = normalizeArray(payloadItems(payload))
    .map((entry) => ({
      city_id: asString(entry.city_id),
      province_id: asString(entry.province_id),
      province: asString(entry.province),
      city_name: asString(entry.city_name),
      type: asString(entry.type),
      postal_code: asString(entry.postal_code),
    }))
    .filter((entry) => entry.city_id.length > 0 && entry.city_name.length > 0)

  cacheSet(cacheKey, cities)

  return cities
}

export async function getDistricts(cityId: string): Promise<RajaOngkirDistrict[]> {
  const parsedCityId = idSchema.safeParse(String(cityId).trim())
  if (!parsedCityId.success) {
    throw new RajaOngkirError("validation", "ID kota tidak valid.")
  }

  const cacheKey = `districts:${cacheNamespace()}:${parsedCityId.data}`
  const cached = cacheGet<RajaOngkirDistrict[]>(cacheKey)
  if (cached) {
    return cached
  }

  const komerce = isRajaOngkirKomerce()
  const payload = await requestRajaOngkir<NormalizedPayload>({
    method: "GET",
    path: komerce ? `/destination/district/${parsedCityId.data}` : "/district",
    ...(komerce ? {} : { query: { city: parsedCityId.data } }),
  })

  const districts = normalizeArray(payloadItems(payload))
    .map((entry) => ({
      district_id: asString(komerce ? entry.id : entry.district_id),
      city_id: asString(komerce ? parsedCityId.data : entry.city_id),
      district_name: asString(komerce ? entry.name : entry.district_name),
      postal_code: asString(entry.postal_code),
    }))
    .filter((entry) => entry.district_id.length > 0 && entry.district_name.length > 0)

  cacheSet(cacheKey, districts)

  return districts
}

export const searchDomesticDestinations = async (
  search: string
): Promise<KomerceDestination[]> => {
  const normalized = search.trim()
  if (!normalized) {
    return []
  }

  const cacheKey = `destination:${cacheNamespace()}:${normalized.toLowerCase()}`
  const cached = cacheGet<KomerceDestination[]>(cacheKey)
  if (cached) {
    return cached
  }

  const payload = await requestRajaOngkir<NormalizedPayload>({
    method: "GET",
    path: "/destination/domestic-destination",
    query: { search: normalized, limit: "20", offset: "0" },
    attempts: 2,
  })

  const destinations = normalizeArray(payloadItems(payload))
    .map((entry) => ({
      id: asString(entry.id),
      label: asString(entry.label),
      province: asString(entry.province_name),
      city: asString(entry.city_name),
      district: asString(entry.district_name),
      subdistrict: asString(entry.subdistrict_name),
      postalCode: asString(entry.zip_code),
    }))
    .filter((entry) => entry.id.length > 0)

  cacheSet(cacheKey, destinations)

  return destinations
}

const normalizeLocationName = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(kota|kabupaten|kab|kodya)\b/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()

export async function resolveCityIdFromAddress(input: {
  city?: string | null
  province?: string | null
  postalCode?: string | null
  district?: string | null
}): Promise<string> {
  const cityName = normalizeLocationName(input.city ?? "")
  const provinceName = normalizeLocationName(input.province ?? "")
  const postalCode = (input.postalCode ?? "").trim()

  console.info("[rajaongkir] resolving destination from address", {
    city: input.city ?? null,
    province: input.province ?? null,
    postal_code: input.postalCode ?? null,
    district: input.district ?? null,
  })

  if (!cityName && !postalCode) {
    throw new RajaOngkirError(
      "validation",
      "Kota atau kode pos tujuan wajib diisi untuk menghitung ongkir."
    )
  }

  if (isRajaOngkirKomerce()) {
    const queries = new Set<string>()
    if (postalCode) {
      queries.add(postalCode)
    }
    if (cityName) {
      queries.add(cityName)
    }
    const rawDistrict = (input.district ?? "").trim()
    if (rawDistrict) {
      queries.add(rawDistrict)
    }

    const groups = await Promise.all(
      [...queries].map((query) => searchDomesticDestinations(query))
    )
    const candidates = new Map<string, KomerceDestination>()

    for (const group of groups) {
      for (const candidate of group) {
        candidates.set(candidate.id, candidate)
      }
    }

    const districtName = normalizeLocationName(rawDistrict)
    let bestMatch: { id: string; score: number } | undefined

    for (const candidate of candidates.values()) {
      let score = 0
      const candidateCity = normalizeLocationName(candidate.city)
      const candidateProvince = normalizeLocationName(candidate.province)
      const candidateDistrict = normalizeLocationName(candidate.district)
      const candidatePostal = candidate.postalCode.trim()

      if (postalCode && candidatePostal === postalCode) {
        score += 6
      } else if (
        postalCode &&
        postalCode.length >= 3 &&
        candidatePostal.startsWith(postalCode.slice(0, 3))
      ) {
        score += 2
      }

      if (cityName && candidateCity === cityName) {
        score += 5
      } else if (
        cityName &&
        (candidateCity.includes(cityName) || cityName.includes(candidateCity))
      ) {
        score += 3
      }

      if (provinceName && candidateProvince === provinceName) {
        score += 3
      } else if (
        provinceName &&
        (candidateProvince.includes(provinceName) || provinceName.includes(candidateProvince))
      ) {
        score += 1
      }

      if (districtName && candidateDistrict === districtName) {
        score += 2
      } else if (
        districtName &&
        (candidateDistrict.includes(districtName) || districtName.includes(candidateDistrict))
      ) {
        score += 1
      }

      if (score > 0 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: candidate.id, score }
      }
    }

    const minimumScore = postalCode ? 2 : 4
    if (!bestMatch || bestMatch.score < minimumScore) {
      console.warn("[rajaongkir] destination not found", {
        city: input.city ?? null,
        province: input.province ?? null,
        postal_code: input.postalCode ?? null,
        district: input.district ?? null,
        candidates: candidates.size,
        best_score: bestMatch?.score ?? 0,
      })

      throw new RajaOngkirError(
        "validation",
        "Kota tujuan tidak ditemukan dalam data RajaOngkir. Periksa kembali kota dan kode pos Anda."
      )
    }

    console.info("[rajaongkir] destination resolved", {
      destination: bestMatch.id,
      score: bestMatch.score,
      candidates: candidates.size,
      provider: "komerce",
    })

    return bestMatch.id
  }

  const cities = await getCities()
  let bestMatch: { id: string; score: number } | undefined

  for (const city of cities) {
    let score = 0
    const candidateCity = normalizeLocationName(city.city_name)
    const candidateProvince = normalizeLocationName(city.province)

    if (postalCode && city.postal_code === postalCode) {
      score += 6
    } else if (postalCode && postalCode.length >= 3 && city.postal_code.startsWith(postalCode.slice(0, 3))) {
      score += 2
    }

    if (cityName && candidateCity === cityName) {
      score += 5
    } else if (
      cityName &&
      (candidateCity.includes(cityName) || cityName.includes(candidateCity))
    ) {
      score += 3
    }

    if (provinceName && candidateProvince === provinceName) {
      score += 3
    } else if (
      provinceName &&
      (candidateProvince.includes(provinceName) || provinceName.includes(candidateProvince))
    ) {
      score += 1
    }

    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { id: city.city_id, score }
    }
  }

  if (!bestMatch || bestMatch.score < 4) {
    console.warn("[rajaongkir] destination not found", {
      city: input.city ?? null,
      province: input.province ?? null,
      postal_code: input.postalCode ?? null,
      candidates: cities.length,
      best_score: bestMatch?.score ?? 0,
    })

    throw new RajaOngkirError(
      "validation",
      "Kota tujuan tidak ditemukan dalam data RajaOngkir. Periksa kembali kota dan kode pos Anda."
    )
  }

  console.info("[rajaongkir] destination resolved", {
    destination: bestMatch.id,
    score: bestMatch.score,
    candidates: cities.length,
  })

  return bestMatch.id
}

export interface ResolvedDestination {
  destination: string
  destinationType: RajaOngkirLocationType
  source: "explicit" | "city_id" | "district_id" | "address"
}

export async function resolveDestination(input: {
  destination?: unknown
  cityId?: unknown
  districtId?: unknown
  city?: string | null
  province?: string | null
  postalCode?: string | null
  district?: string | null
  requestedType?: unknown
}): Promise<ResolvedDestination> {
  const requestedType =
    input.requestedType === "city" || input.requestedType === "district"
      ? input.requestedType
      : undefined

  const explicit = normalizeNumericId(input.destination)
  if (explicit) {
    return {
      destination: explicit,
      destinationType: requestedType ?? "city",
      source: "explicit",
    }
  }

  const cityId = normalizeNumericId(input.cityId)
  if (cityId) {
    return {
      destination: cityId,
      destinationType: requestedType ?? "city",
      source: "city_id",
    }
  }

  const districtId = normalizeNumericId(input.districtId)
  if (districtId) {
    return {
      destination: districtId,
      destinationType: requestedType ?? "district",
      source: "district_id",
    }
  }

  const destination = await resolveCityIdFromAddress({
    city: input.city,
    province: input.province,
    postalCode: input.postalCode,
    district: input.district,
  })

  return {
    destination,
    destinationType: requestedType ?? "city",
    source: "address",
  }
}

const parseCostResults = (results: unknown, fallbackCourier: string): ShippingQuote[] => {
  const quotes: ShippingQuote[] = []

  for (const courierResult of normalizeArray(results)) {
    const courier = asString(courierResult.code) || fallbackCourier
    const courierName = asString(courierResult.name) || courier

    for (const serviceEntry of normalizeArray(courierResult.costs)) {
      const service = asString(serviceEntry.service)
      const serviceDescription = asString(serviceEntry.description)

      for (const costEntry of normalizeArray(serviceEntry.cost)) {
        const price = Number(costEntry.value)
        if (!Number.isFinite(price) || price < 0) {
          continue
        }

        quotes.push({
          courier,
          courierName,
          service,
          serviceDescription,
          etd: asString(costEntry.etd),
          price,
          note: asString(costEntry.note),
        })
      }
    }
  }

  return quotes
}

const parseKomerceCostResults = (results: unknown, fallbackCourier: string): ShippingQuote[] =>
  normalizeArray(results)
    .map((entry) => ({
      courier: asString(entry.code) || fallbackCourier,
      courierName: asString(entry.name) || fallbackCourier.toUpperCase(),
      service: asString(entry.service),
      serviceDescription: asString(entry.description),
      etd: asString(entry.etd),
      price: Number(entry.cost),
      note: "",
    }))
    .filter(
      (quote) =>
        Number.isFinite(quote.price) && quote.price >= 0 && quote.service.length > 0
    )

type CourierCallResult =
  | { ok: true; quotes: ShippingQuote[] }
  | { ok: false; error: CourierQuoteError }

const toCourierQuoteError = (error: unknown, courier: string): CourierQuoteError => {
  if (error instanceof RajaOngkirError) {
    return {
      courier,
      code: error.kind,
      message: error.message,
    }
  }

  return {
    courier,
    code: "unknown_error",
    message: "Gagal mengambil tarif untuk kurir ini.",
  }
}

export async function calculateShippingCost(
  input: CalculateShippingCostInput
): Promise<CalculateShippingCostResult> {
  const parsedOrigin = idSchema.safeParse(String(input.origin ?? "").trim())
  const parsedDestination = idSchema.safeParse(String(input.destination ?? "").trim())
  const parsedWeight = z
    .number()
    .int()
    .min(1)
    .max(MAX_SHIPPING_WEIGHT_GRAMS)
    .safeParse(input.weight)

  if (!parsedOrigin.success || !parsedDestination.success || !parsedWeight.success) {
    throw new RajaOngkirError(
      "validation",
      `Origin dan destination harus berupa ID numerik, weight antara 1-${MAX_SHIPPING_WEIGHT_GRAMS} gram.`
    )
  }

  const parsedOriginType = input.originType
    ? locationTypeSchema.safeParse(input.originType)
    : undefined
  const parsedDestinationType = input.destinationType
    ? locationTypeSchema.safeParse(input.destinationType)
    : undefined

  if (parsedOriginType?.success === false || parsedDestinationType?.success === false) {
    throw new RajaOngkirError("validation", "Tipe lokasi harus city atau district.")
  }

  const rawCouriers = Array.isArray(input.courier) ? input.courier : [input.courier]
  const couriers: string[] = []

  for (const rawCourier of rawCouriers) {
    const parsed = courierSchema.safeParse(String(rawCourier ?? "").trim().toLowerCase())
    if (parsed.success && !couriers.includes(parsed.data)) {
      couriers.push(parsed.data)
    }
  }

  if (couriers.length === 0) {
    throw new RajaOngkirError("validation", "Minimal satu kurir harus diberikan.")
  }

  if (couriers.length > 8) {
    throw new RajaOngkirError("validation", "Maksimal 8 kurir untuk setiap permintaan.")
  }

  const quotes: ShippingQuote[] = []
  const errors: CourierQuoteError[] = []
  const originType = parsedOriginType?.success ? parsedOriginType.data : undefined
  const destinationType = parsedDestinationType?.success ? parsedDestinationType.data : undefined

  for (let index = 0; index < couriers.length; index += 3) {
    const batch = couriers.slice(index, index + 3)

    const results = await Promise.all<CourierCallResult>(
      batch.map(async (courier) => {
        try {
          const komerce = isRajaOngkirKomerce()
          const useDistrictEndpoint =
            komerce && (originType === "district" || destinationType === "district")
          const payload = await requestRajaOngkir<NormalizedPayload>({
            method: "POST",
            path: komerce
              ? useDistrictEndpoint
                ? "/calculate/district/domestic-cost"
                : "/calculate/domestic-cost"
              : "/cost",
            form: {
              origin: parsedOrigin.data,
              destination: parsedDestination.data,
              weight: String(parsedWeight.data),
              courier,
              ...(komerce
                ? { price: "lowest" }
                : {
                    ...(originType ? { originType } : {}),
                    ...(destinationType ? { destinationType } : {}),
                  }),
            },
          })

          return {
            ok: true as const,
            quotes: komerce
              ? parseKomerceCostResults(payloadItems(payload), courier)
              : parseCostResults(payloadItems(payload), courier),
          }
        } catch (error: unknown) {
          return {
            ok: false as const,
            error: toCourierQuoteError(error, courier),
          }
        }
      })
    )

    for (const result of results) {
      if (result.ok) {
        quotes.push(...result.quotes)
      } else {
        errors.push(result.error)
      }
    }
  }

  quotes.sort((left, right) => left.price - right.price)

  return {
    origin: parsedOrigin.data,
    destination: parsedDestination.data,
    weight: parsedWeight.data,
    couriers,
    quotes,
    errors,
  }
}

export interface WaybillManifest {
  date: string
  description: string
  location: string
}

export interface WaybillTrackingResult {
  awb: string
  courier: string
  status: string
  delivered: boolean
  manifests: WaybillManifest[]
}

const waybillSchema = z
  .string()
  .trim()
  .min(3, "Nomor resi minimal 3 karakter.")
  .max(64, "Nomor resi maksimal 64 karakter.")
  .regex(/^[A-Za-z0-9-]+$/, "Nomor resi hanya boleh berisi huruf, angka, dan tanda hubung.")

const toRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const trackingCacheGet = <T>(key: string): T | undefined => {
  const entry = trackingCache.get(key)
  if (!entry) {
    return undefined
  }

  if (entry.expiresAt <= Date.now()) {
    trackingCache.delete(key)
    return undefined
  }

  return entry.value as T
}

const trackingCacheSet = (key: string, value: unknown): void => {
  trackingCache.delete(key)
  trackingCache.set(key, {
    value,
    expiresAt: Date.now() + TRACKING_CACHE_TTL_MS,
  })

  while (trackingCache.size > CACHE_MAX_ENTRIES) {
    const oldest = trackingCache.keys().next()
    if (oldest.done) {
      break
    }
    trackingCache.delete(oldest.value)
  }
}

const DELIVERED_HINTS =
  /delivered|diterima|terkirim|tuntas|sampai tujuan|success|sukses|received/i

/**
 * Tolerant parser for the Komerce waybill-tracking response. Komerce has used
 * a couple of shapes over time (a flat `data` object, or `data.summary` +
 * `data.detail`), so we accept all of them and normalise to one structure.
 */
const parseWaybillTracking = (
  payload: unknown,
  awb: string,
  courier: string
): WaybillTrackingResult => {
  const root = toRecord(payload)
  const nestedSummary = toRecord(root.summary)
  const summary = Object.keys(nestedSummary).length > 0 ? nestedSummary : root

  const rawManifests =
    root.detail ??
    root.manifests ??
    root.history ??
    summary.detail ??
    summary.manifests ??
    summary.history ??
    []

  const manifests = normalizeArray(rawManifests)
    .map((entry) => ({
      date: asString(
        entry.date ?? entry.manifest_date ?? entry.datetime ?? entry.time
      ),
      description: asString(
        entry.desc ??
          entry.description ??
          entry.manifest_description ??
          entry.status ??
          entry.note
      ),
      location: asString(
        entry.location ?? entry.city ?? entry.manifest_location ?? entry.branch
      ),
    }))
    .filter((manifest) => manifest.date.length > 0 || manifest.description.length > 0)

  const status = asString(
    summary.status ??
      summary.desc ??
      summary.description ??
      manifests[0]?.description ??
      ""
  )

  const delivered =
    DELIVERED_HINTS.test(status) ||
    manifests.some((manifest) => DELIVERED_HINTS.test(manifest.description))

  return { awb, courier, status, delivered, manifests }
}

/**
 * Looks up the live courier manifest for a waybill. Only available on the
 * Komerce RajaOngkir plan; Starter throws `unsupported` so callers can fall
 * back to the official courier tracking URL. Results are cached in-memory for
 * a few minutes to stay friendly with upstream rate limits.
 */
export async function trackWaybill(input: {
  awb: string
  courier: string
}): Promise<WaybillTrackingResult> {
  const parsedAwb = waybillSchema.safeParse(String(input.awb ?? ""))
  if (!parsedAwb.success) {
    throw new RajaOngkirError("validation", formatZodError(parsedAwb.error))
  }

  const parsedCourier = courierSchema.safeParse(
    String(input.courier ?? "").trim().toLowerCase()
  )
  if (!parsedCourier.success) {
    throw new RajaOngkirError("validation", "Kode kurir tidak valid.")
  }

  if (!isRajaOngkirKomerce()) {
    throw new RajaOngkirError(
      "unsupported",
      "Pelacakan otomatis hanya tersedia pada akun RajaOngkir Komerce."
    )
  }

  const awb = parsedAwb.data
  const courier = parsedCourier.data
  const cacheKey = `tracking:${cacheNamespace()}:${courier}:${awb.toUpperCase()}`
  const cached = trackingCacheGet<WaybillTrackingResult>(cacheKey)
  if (cached) {
    return cached
  }

  const payload = await requestRajaOngkir<NormalizedPayload>({
    method: "POST",
    path: "/track/waybill",
    form: { awb, courier },
    attempts: 2,
  })

  const result = parseWaybillTracking(payloadItems(payload), awb, courier)
  trackingCacheSet(cacheKey, result)

  return result
}

export interface HttpErrorResponse {
  status: number
  body: {
    code: string
    message: string
  }
}

export function toHttpError(error: unknown): HttpErrorResponse {
  if (error instanceof RajaOngkirError) {
    switch (error.kind) {
      case "validation":
        return { status: 400, body: { code: "invalid_argument", message: error.message } }
      case "config":
        return { status: 503, body: { code: "rajaongkir_not_configured", message: error.message } }
      case "timeout":
        return { status: 504, body: { code: "rajaongkir_timeout", message: error.message } }
      case "request":
        return { status: 502, body: { code: "rajaongkir_unreachable", message: error.message } }
      case "upstream":
        return { status: 502, body: { code: "rajaongkir_upstream_error", message: error.message } }
      case "invalid_response":
        return { status: 502, body: { code: "rajaongkir_invalid_response", message: error.message } }
      case "unsupported":
        return { status: 501, body: { code: "rajaongkir_tracking_unsupported", message: error.message } }
    }
  }

  return {
    status: 500,
    body: {
      code: "internal_error",
      message: "Terjadi kesalahan saat memproses permintaan ongkir.",
    },
  }
}

export const formatZodError = (
  error: { issues: Array<{ message: string }> }
): string => error.issues.map((issue) => issue.message).join("; ")
