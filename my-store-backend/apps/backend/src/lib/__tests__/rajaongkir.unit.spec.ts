import { calculateCartWeight, CartShippingError } from "../cart-shipping"
import {
  calculateShippingCost,
  clearRajaOngkirCache,
  getCities,
  normalizeNumericId,
  RajaOngkirError,
  resolveCityIdFromAddress,
  resolveDestination,
  toHttpError,
} from "../rajaongkir"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  })

const komerceSuccess = (data: unknown) => ({
  meta: { message: "Success", code: 200, status: "success" },
  data,
})

describe("rajaongkir helper", () => {
  const originalEnv = {
    apiKey: process.env.RAJAONGKIR_API_KEY,
    baseUrl: process.env.RAJAONGKIR_BASE_URL,
    timeout: process.env.RAJAONGKIR_TIMEOUT_MS,
  }

  let fetchSpy: jest.SpyInstance

  beforeEach(() => {
    process.env.RAJAONGKIR_API_KEY = "test-key"
    process.env.RAJAONGKIR_BASE_URL = "https://rajaongkir.komerce.id/api/v1"
    delete process.env.RAJAONGKIR_TIMEOUT_MS
    clearRajaOngkirCache()
    fetchSpy = jest.spyOn(globalThis, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()

    if (originalEnv.apiKey === undefined) {
      delete process.env.RAJAONGKIR_API_KEY
    } else {
      process.env.RAJAONGKIR_API_KEY = originalEnv.apiKey
    }

    if (originalEnv.baseUrl === undefined) {
      delete process.env.RAJAONGKIR_BASE_URL
    } else {
      process.env.RAJAONGKIR_BASE_URL = originalEnv.baseUrl
    }

    if (originalEnv.timeout === undefined) {
      delete process.env.RAJAONGKIR_TIMEOUT_MS
    } else {
      process.env.RAJAONGKIR_TIMEOUT_MS = originalEnv.timeout
    }
  })

  it("mengirim header dan form Komerce serta mengurutkan tarif", async () => {
    fetchSpy.mockResolvedValue(
      ok(
        komerceSuccess([
          {
            name: "Jalur Nugraha Ekakurir (JNE)",
            code: "jne",
            service: "REG",
            description: "Layanan Reguler",
            cost: 15000,
            etd: "2 day",
          },
          {
            name: "Jalur Nugraha Ekakurir (JNE)",
            code: "jne",
            service: "YES",
            description: "Yakin Esok Sampai",
            cost: 25000,
            etd: "1 day",
          },
        ])
      )
    )

    const result = await calculateShippingCost({
      origin: "46722",
      destination: "46720",
      weight: 1000,
      courier: "jne",
    })

    const [url, init] = fetchSpy.mock.calls[0]
    const headers = init?.headers as Record<string, string>

    expect(String(url)).toBe(
      "https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost"
    )
    expect(headers.key).toBe("test-key")
    expect(headers["content-type"]).toBe("application/x-www-form-urlencoded")
    expect(init?.body).toBe(
      "origin=46722&destination=46720&weight=1000&courier=jne&price=lowest"
    )
    expect(result.quotes.map((quote) => quote.price)).toEqual([15000, 25000])
    expect(result.quotes[0]).toMatchObject({
      courier: "jne",
      courierName: "Jalur Nugraha Ekakurir (JNE)",
      service: "REG",
      etd: "2 day",
    })
    expect(result.errors).toEqual([])
  })

  it("memakai endpoint district saat tipe tujuan district", async () => {
    fetchSpy.mockResolvedValue(ok(komerceSuccess([])))

    await calculateShippingCost({
      origin: "3893",
      destination: "3894",
      weight: 1000,
      courier: "jne",
      destinationType: "district",
    })

    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      "https://rajaongkir.komerce.id/api/v1/calculate/district/domestic-cost"
    )
  })

  it("menyembunyikan API key pada pesan error upstream", async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          meta: { message: "API key test-key tidak valid", code: 401, status: "error" },
          data: null,
        }),
        { status: 401 }
      )
    )

    await expect(getCities("1")).rejects.toMatchObject({
      kind: "upstream",
      message: "API key [REDACTED] tidak valid",
    })
  })

  it("mencocokkan tujuan Komerce dari alamat dan menolak kota yang tidak dikenal", async () => {
    fetchSpy.mockImplementation(async (input: string | URL) => {
      const url = new URL(String(input))
      const search = url.searchParams.get("search")

      if (search === "65125") {
        return ok(
          komerceSuccess([
            {
              id: 46722,
              label: "BLIMBING, BLIMBING, MALANG, JAWA TIMUR, 65125",
              province_name: "JAWA TIMUR",
              city_name: "MALANG",
              district_name: "BLIMBING",
              subdistrict_name: "BLIMBING",
              zip_code: "65125",
            },
          ])
        )
      }

      return ok(komerceSuccess([]))
    })

    await expect(
      resolveCityIdFromAddress({
        city: "Malang",
        province: "Jawa Timur",
        postalCode: "65125",
      })
    ).resolves.toBe("46722")

    await expect(
      resolveCityIdFromAddress({ city: "Kota Angka" })
    ).rejects.toMatchObject({ kind: "validation" })
  })

  it("mencoba ulang lookup saat permintaan timeout", async () => {
    const timeoutError = Object.assign(new Error("timeout"), { name: "TimeoutError" })
    fetchSpy
      .mockRejectedValueOnce(timeoutError)
      .mockImplementation(async (input: string | URL) => {
        const path = new URL(String(input)).pathname

        if (path.includes("/destination/city/")) {
          return ok(komerceSuccess([{ id: 391, name: "MALANG" }]))
        }

        return ok(komerceSuccess([{ id: 18, name: "JAWA TIMUR" }]))
      })

    await expect(getCities("18")).resolves.toMatchObject([
      { city_id: "391", city_name: "MALANG" },
    ])
    expect(fetchSpy.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it("mencoba ulang gateway error 522 dan memakai detail responsnya", async () => {
    fetchSpy
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            meta: { message: "Cloudflare could not reach RajaOngkir.", code: 522, status: "error" },
            data: null,
          }),
          { status: 522 }
        )
      )
      .mockResolvedValueOnce(ok(komerceSuccess([{ id: 1, name: "JAWA BARAT" }])))
      .mockResolvedValueOnce(ok(komerceSuccess([{ id: 2, name: "BANDUNG" }])))

    await expect(getCities("1")).resolves.toMatchObject([
      { city_id: "2", city_name: "BANDUNG" },
    ])
    expect(fetchSpy).toHaveBeenCalledTimes(3)
  })

  it("memprioritaskan ID numerik eksplisit tanpa memanggil API lookup", async () => {
    expect(normalizeNumericId("255")).toBe("255")
    expect(normalizeNumericId(255)).toBe("255")
    expect(normalizeNumericId("Malang")).toBeUndefined()

    await expect(
      resolveDestination({ destination: "255", city: "Malang" })
    ).resolves.toMatchObject({
      destination: "255",
      destinationType: "city",
      source: "explicit",
    })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("tetap mendukung format respons legacy RajaOngkir", async () => {
    process.env.RAJAONGKIR_BASE_URL = "https://api.rajaongkir.com/basic"
    fetchSpy.mockResolvedValue(
      ok({
        rajaongkir: {
          status: { code: 200, description: "OK" },
          results: [
            {
              code: "jne",
              name: "JNE",
              costs: [
                {
                  service: "REG",
                  description: "Regular",
                  cost: [{ value: 15000, etd: "2-3", note: "" }],
                },
              ],
            },
          ],
        },
      })
    )

    const result = await calculateShippingCost({
      origin: "1",
      destination: "2",
      weight: 1000,
      courier: "jne",
    })

    expect(String(fetchSpy.mock.calls[0][0])).toBe("https://api.rajaongkir.com/basic/cost")
    expect(result.quotes).toMatchObject([{ price: 15000, service: "REG" }])
  })

  it("mengembalikan respons error yang aman saat konfigurasi belum diisi", async () => {
    delete process.env.RAJAONGKIR_API_KEY

    await expect(getCities()).rejects.toBeInstanceOf(RajaOngkirError)
    expect(toHttpError(new RajaOngkirError("config", "Belum dikonfigurasi."))).toMatchObject({
      status: 503,
      body: { code: "rajaongkir_not_configured" },
    })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe("calculateCartWeight", () => {
  it("menjumlahkan berat variant per kuantitas dan mengabaikan item tanpa pengiriman", () => {
    const result = calculateCartWeight({
      id: "cart_1",
      items: [
        {
          id: "item_1",
          quantity: 2,
          requires_shipping: true,
          variant: { weight: 500 },
        },
        {
          id: "item_2",
          quantity: 1,
          requires_shipping: false,
          variant: { weight: 5000 },
        },
        {
          id: "item_3",
          quantity: 1,
          requires_shipping: true,
          metadata: { weight_grams: 750 },
        },
      ],
    })

    expect(result).toEqual({
      weight: 1750,
      shippableItems: 2,
      estimatedItems: [],
    })
  })

  it("menolak keranjang tanpa item yang dikirim", () => {
    expect(() => calculateCartWeight({ id: "cart_1", items: [] })).toThrow(CartShippingError)
  })
})
