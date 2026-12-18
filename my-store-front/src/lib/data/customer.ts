"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import {
  buildAddressMetadata,
  normalizePhoneNumber,
  readAddressField,
} from "@lib/util/address-metadata"
import { REFUND_ACCOUNT_METADATA_KEYS } from "@lib/util/refund-account"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  getPendingSignup,
  normalizeAuthToken,
  removeAuthToken,
  removeCartId,
  removePendingSignup,
  setAuthToken,
  setPendingSignup,
} from "./cookies"

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  process.env.MEDUSA_BACKEND_URL ||
  "http://localhost:9000"

const NETWORK_ERROR_MESSAGE = `Tidak dapat terhubung ke server (${BACKEND_URL}). Pastikan backend Medusa sudah berjalan, lalu coba lagi.`

type BackendRequestInit = RequestInit & { timeoutMs?: number }

/**
 * Single entry point for calling the custom Medusa auth endpoints. It adds a
 * timeout, always parses the body safely (never throws on non-JSON) and
 * converts low-level network failures into human-readable messages so the UI
 * never surfaces a raw `TypeError: fetch failed`.
 */
async function backendRequest<T = any>(
  path: string,
  init?: BackendRequestInit
): Promise<T> {
  const { timeoutMs = 20000, ...rest } = init || {}
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      cache: "no-store",
      ...rest,
      signal: controller.signal,
    })

    const raw = await res.text().catch(() => "")
    let data: any = {}
    if (raw) {
      try {
        data = JSON.parse(raw)
      } catch {
        data = { message: raw }
      }
    }

    if (!res.ok) {
      throw new Error(
        data?.message || `Permintaan ke server gagal (status ${res.status}).`
      )
    }

    return data as T
  } catch (error: any) {
    if (error?.name === "AbortError") {
      throw new Error("Server tidak merespons (timeout). Silakan coba lagi.")
    }
    if (
      error instanceof TypeError ||
      /fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(error?.message || "")
    ) {
      throw new Error(NETWORK_ERROR_MESSAGE)
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

async function postBackend(path: string, body: any) {
  return backendRequest(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export const retrieveCustomer =
  async (): Promise<HttpTypes.StoreCustomer | null> => {
    const authHeaders = await getAuthHeaders()

    if (!("authorization" in authHeaders)) return null

    const headers = {
      ...authHeaders,
    }

    const next = {
      ...(await getCacheOptions("customers")),
      revalidate: 300,
    }

    return await sdk.client
      .fetch<{ customer: HttpTypes.StoreCustomer }>(`/store/customers/me`, {
        method: "GET",
        query: {
          fields:
            "id,email,first_name,last_name,phone,company,metadata,created_at,updated_at,*addresses,+addresses.metadata",
        },
        headers,
        next,
        cache: "force-cache",
      })
      .then(({ customer }) => customer)
      .catch(() => null)
  }

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const updateRes = await sdk.store.customer
    .update(body, {}, headers)
    .then(({ customer }) => customer)
    .catch(medusaError)

  const cacheTag = await getCacheTag("customers")
  revalidateTag(cacheTag)

  return updateRes
}

type SaveRefundAccountResult = {
  success: boolean
  error: string | null
}

/**
 * Persists the customer's refund destination bank account under
 * `customer.metadata`. The keys mirror the backend dispute helper / admin
 * "Catat Refund" form so the admin auto-fill never drifts. Existing metadata
 * is preserved by merging onto the current values.
 */
export const saveRefundAccount = async (
  _currentState: Record<string, unknown>,
  formData: FormData
): Promise<SaveRefundAccountResult> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!("authorization" in headers)) {
    return { success: false, error: "Sesi tidak ditemukan. Silakan masuk ulang." }
  }

  const bankName = ((formData.get("refund_bank_name") as string) || "").trim()
  const accountNumber = (
    (formData.get("refund_account_number") as string) || ""
  ).trim()
  const accountHolder = (
    (formData.get("refund_account_holder") as string) || ""
  ).trim()

  try {
    // Read the current metadata first so unrelated keys are not wiped when the
    // admin-created metadata is written back.
    let existingMetadata: Record<string, unknown> = {}
    try {
      const { customer } = await sdk.store.customer.retrieve({}, headers)
      existingMetadata =
        (customer?.metadata as Record<string, unknown> | null) ?? {}
    } catch {
      existingMetadata = {}
    }

    const metadata: Record<string, unknown> = {
      ...existingMetadata,
      [REFUND_ACCOUNT_METADATA_KEYS.bank_name]: bankName || null,
      [REFUND_ACCOUNT_METADATA_KEYS.account_number]: accountNumber || null,
      [REFUND_ACCOUNT_METADATA_KEYS.account_holder]: accountHolder || null,
    }

    await sdk.store.customer.update({ metadata }, {}, headers)

    const cacheTag = await getCacheTag("customers")
    revalidateTag(cacheTag)

    return { success: true, error: null }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Gagal menyimpan data rekening.",
    }
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type PendingSignupPayload = {
  email: string
  password: string
  first_name?: string
  last_name?: string
  phone?: string
}

type SignupOtpResult =
  | { success: true; email: string; message?: string }
  | { success: false; message: string }

type CompleteSignupInput = Partial<PendingSignupPayload> & { email?: string }

async function requestSignupOtpAction(
  _currentState: unknown,
  formData: FormData
): Promise<SignupOtpResult> {
  const email = ((formData.get("email") as string) || "").trim().toLowerCase()
  const password = (formData.get("password") as string) || ""
  const firstName = ((formData.get("first_name") as string) || "").trim()
  const lastName = ((formData.get("last_name") as string) || "").trim()
  const phone = ((formData.get("phone") as string) || "").trim()

  if (!EMAIL_PATTERN.test(email)) {
    return { success: false, message: "Alamat email tidak valid." }
  }
  if (!password) {
    return { success: false, message: "Email dan password wajib diisi." }
  }
  if (password.length < 8) {
    return { success: false, message: "Password minimal 8 karakter." }
  }

  try {
    const data = await postBackend("/auth/send-otp", {
      email,
      password,
      first_name: firstName,
      last_name: lastName,
      phone,
    })

    await setPendingSignup({
      email,
      password,
      first_name: firstName,
      last_name: lastName,
      phone,
    })

    return {
      success: true,
      email,
      message: data?.message || "Kode OTP telah dikirim ke email Anda.",
    }
  } catch (error: any) {
    return { success: false, message: error?.message || "Gagal mengirim OTP." }
  }
}

export async function requestSignupOtp(
  currentState: unknown,
  formData: FormData
): Promise<SignupOtpResult> {
  return requestSignupOtpAction(currentState, formData)
}

export async function signup(
  currentState: unknown,
  formData: FormData
): Promise<SignupOtpResult> {
  return requestSignupOtpAction(currentState, formData)
}

export async function resendSignupOtp(emailRaw: string) {
  const email = (emailRaw || "").trim().toLowerCase()

  if (!EMAIL_PATTERN.test(email)) {
    return { success: false, message: "Alamat email tidak valid." }
  }

  try {
    const data = await postBackend("/auth/send-otp", { email, resend: true })
    return {
      success: true,
      message: data?.message || "Kode OTP baru telah dikirim.",
    }
  } catch (error: any) {
    return { success: false, message: error?.message || "Gagal mengirim ulang OTP." }
  }
}

export async function verifySignupOtp(emailRaw: string, otpRaw: string) {
  const email = (emailRaw || "").trim().toLowerCase()
  const otp = (otpRaw || "").replace(/\D/g, "").slice(0, 6)

  if (!EMAIL_PATTERN.test(email)) {
    return { success: false, message: "Alamat email tidak valid." }
  }
  if (otp.length !== 6) {
    return { success: false, message: "Kode OTP harus terdiri dari 6 digit." }
  }

  try {
    const data = await postBackend("/auth/verify-otp", { email, otp })
    return {
      success: true,
      message: data?.message || "Email berhasil diverifikasi.",
    }
  } catch (error: any) {
    return { success: false, message: error?.message || "Kode OTP tidak valid." }
  }
}

export async function completeVerifiedSignup(pending?: CompleteSignupInput) {
  const stored = await getPendingSignup()
  const email = (pending?.email || stored?.email || "").trim().toLowerCase()
  const password = pending?.password || stored?.password || ""
  const firstName = pending?.first_name ?? stored?.first_name ?? ""
  const lastName = pending?.last_name ?? stored?.last_name ?? ""
  const phone = pending?.phone ?? stored?.phone ?? ""

  if (!EMAIL_PATTERN.test(email) || !password) {
    return {
      success: false,
      message:
        "Sesi pendaftaran tidak ditemukan atau sudah kedaluwarsa. Silakan daftar ulang.",
    }
  }

  try {
    let status: any = {}
    try {
      status = await backendRequest(
        `/auth/register?email=${encodeURIComponent(email)}`
      )
    } catch (statusError: any) {
      return {
        success: false,
        message:
          statusError?.message ||
          "Tidak dapat memeriksa status verifikasi email.",
      }
    }

    if (!status?.verified) {
      return {
        success: false,
        message: status?.message || "Email belum terverifikasi.",
      }
    }

    let registrationToken: string | null = null
    let authToken: string | null = null

    try {
      registrationToken = normalizeAuthToken(
        await sdk.auth.register("customer", "emailpass", { email, password })
      )
      authToken = registrationToken
    } catch (registerError) {
      try {
        const loginResult = await sdk.auth.login("customer", "emailpass", {
          email,
          password,
        })
        if (typeof loginResult !== "string") {
          throw new Error("Autentikasi memerlukan langkah tambahan.")
        }
        authToken = loginResult
      } catch {
        throw registerError
      }
    }

    if (!authToken) {
      throw new Error("Gagal membuat sesi autentikasi.")
    }

    const authHeaders = { authorization: `Bearer ${authToken}` }
    const customerPayload = {
      email,
      first_name: firstName || "",
      last_name: lastName || "",
      ...(phone ? { phone } : {}),
    }

    let customerExists = false
    if (!registrationToken) {
      try {
        await sdk.store.customer.retrieve({}, authHeaders)
        customerExists = true
      } catch {
        customerExists = false
      }
    }

    let needsUpdate = customerExists

    if (!customerExists) {
      try {
        await sdk.store.customer.create(customerPayload, {}, authHeaders)
      } catch (createError: any) {
        const message = (createError?.message || "").toLowerCase()
        if (message.includes("already") || message.includes("exists")) {
          needsUpdate = true
        } else {
          throw createError
        }
      }
    }

    const loginResult = registrationToken
      ? await sdk.auth.login("customer", "emailpass", { email, password })
      : authToken

    if (typeof loginResult !== "string") {
      throw new Error("Gagal membuat sesi login setelah pendaftaran.")
    }

    await setAuthToken(loginResult)

    if (needsUpdate) {
      try {
        await sdk.store.customer.update(
          {
            first_name: customerPayload.first_name,
            last_name: customerPayload.last_name,
            ...(phone ? { phone } : {}),
          },
          {},
          { authorization: `Bearer ${loginResult}` }
        )
      } catch {
        // The customer record already exists; names are a best-effort update.
      }
    }

    await postBackend("/auth/register", { email }).catch(() => null)

    await removePendingSignup()

    const customerCacheTag = await getCacheTag("customers")
    if (customerCacheTag) {
      revalidateTag(customerCacheTag)
    }

    try {
      await transferCart()
    } catch {
      // Cart transfer is best-effort; the account is already created.
    }

    return { success: true }
  } catch (error: any) {
    return {
      success: false,
      message:
        error?.message || error?.toString() || "Gagal membuat akun.",
    }
  }
}

export async function login(_currentState: unknown, formData: FormData) {
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  try {
    const result = await sdk.auth.login("customer", "emailpass", {
      email,
      password,
    })
    const token = normalizeAuthToken(result)

    if (!token) {
      throw new Error("Gagal memulai sesi login.")
    }

    await setAuthToken(token)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
  } catch (error: any) {
    return error.toString()
  }

  try {
    await transferCart()
  } catch (error: any) {
    return error.toString()
  }
}

export async function linkGoogleCustomer(token: string) {
  return backendRequest<{ success: boolean; customer_id: string }>(
    "/store/auth/google/link",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-publishable-api-key":
          process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "",
      },
      body: JSON.stringify({}),
    }
  )
}

export async function completeGoogleLogin(token: string) {
  const normalized = normalizeAuthToken(token)

  if (!normalized) {
    throw new Error("Invalid Google authentication token.")
  }

  await setAuthToken(normalized)

  const customerCacheTag = await getCacheTag("customers")
  revalidateTag(customerCacheTag)

  try {
    await transferCart()
  } catch {}
}

export async function signout(countryCode: string) {
  await sdk.auth.logout()

  await removeAuthToken()

  const customerCacheTag = await getCacheTag("customers")
  revalidateTag(customerCacheTag)

  await removeCartId()

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)

  redirect(`/${countryCode}/account`)
}

export async function transferCart() {
  const cartId = await getCartId()

  if (!cartId) {
    return
  }

  const headers = await getAuthHeaders()

  await sdk.store.cart.transferCart(cartId, {}, headers)

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)
}

export const addCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const makeDefault = formData.get("is_default") === "on"
  const isDefaultBilling =
    makeDefault || ((currentState.isDefaultBilling as boolean) || false)
  const isDefaultShipping =
    makeDefault || ((currentState.isDefaultShipping as boolean) || false)

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: readAddressField(formData, "company") ?? null,
    address_1: formData.get("address_1") as string,
    address_2: readAddressField(formData, "address_2") ?? null,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
    phone: normalizePhoneNumber(formData.get("phone")),
    address_name: readAddressField(formData, "address_name") ?? null,
    is_default_billing: isDefaultBilling,
    is_default_shipping: isDefaultShipping,
  } as HttpTypes.StoreCreateCustomerAddress

  const metadata = buildAddressMetadata(formData)
  if (Object.keys(metadata).length > 0) {
    address.metadata = metadata
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .createAddress(address, {}, headers)
    .then(async ({ customer }) => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const deleteCustomerAddress = async (
  addressId: string
): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.customer
    .deleteAddress(addressId, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const addressId =
    (currentState.addressId as string) || (formData.get("addressId") as string)

  if (!addressId) {
    return { success: false, error: "Address ID is required" }
  }

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: readAddressField(formData, "company") ?? null,
    address_1: formData.get("address_1") as string,
    address_2: readAddressField(formData, "address_2") ?? null,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
    address_name: readAddressField(formData, "address_name") ?? null,
  } as HttpTypes.StoreUpdateCustomerAddress

  address.phone = normalizePhoneNumber(formData.get("phone"))

  const metadata = buildAddressMetadata(formData)
  if (Object.keys(metadata).length > 0) {
    address.metadata = metadata
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .updateAddress(addressId, address, {}, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

/**
 * Marks a saved address as the customer's default for both shipping and
 * billing. Used by the "Jadikan Alamat Utama" quick action.
 */
export const setDefaultCustomerAddress = async (
  addressId: string
): Promise<{ success: boolean; error: string | null }> => {
  if (!addressId) {
    return { success: false, error: "Address ID is required" }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .updateAddress(
      addressId,
      { is_default_shipping: true, is_default_billing: true },
      {},
      headers
    )
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag)
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}
