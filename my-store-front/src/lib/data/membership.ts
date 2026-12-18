"use server"

import { revalidateTag } from "next/cache"

import { getAuthHeaders, getCacheTag } from "./cookies"

/**
 * Storefront data + actions for the Norda VIP membership and voucher wallet.
 *
 * Every call talks to the custom Medusa store endpoints the same way the rest
 * of the app talks to Medusa: a `fetch` with the publishable key, the customer
 * JWT (from the httpOnly cookie) when a signed-in action is needed, and a safe
 * fallback so a slow/unreachable backend never crashes the UI.
 */

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  process.env.MEDUSA_BACKEND_URL ||
  "http://localhost:9000"

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export type MembershipProvider = "midtrans" | "xendit" | "manual"

export type MembershipVoucherDiscountType =
  | "percentage"
  | "fixed"
  | "free_shipping"

export type MembershipVoucherTemplate = {
  title: string
  description?: string | null
  discount_type: MembershipVoucherDiscountType
  discount_value: number
  min_purchase?: number | null
  valid_days?: number
}

export type MembershipPlan = {
  id: string
  name: string
  description: string | null
  price: number
  duration_days: number
  benefits: string[] | null
  voucher_templates: MembershipVoucherTemplate[] | null
  is_active: boolean
  sort_order: number
}

export type CustomerMembership = {
  id: string
  customer_id: string
  plan_id: string | null
  plan_name: string | null
  status: "pending" | "active" | "expired"
  amount: number | null
  currency_code: string
  payment_provider: MembershipProvider | string | null
  payment_reference: string | null
  started_at: string | null
  expires_at: string | null
}

export type StoreMembershipVoucher = {
  id: string
  customer_id: string
  membership_id: string | null
  promo_code: string
  title: string
  description: string | null
  discount_type: MembershipVoucherDiscountType
  discount_value: number
  min_purchase: number | null
  status: "available" | "used" | "expired"
  promotion_id: string | null
  expires_at: string | null
  used_at: string | null
  is_expired: boolean
}

export type MembershipVoucherCounts = {
  available: number
  used: number
  expired: number
  total: number
}

export type MembershipSnapshot = {
  membership: CustomerMembership | null
  memberships: CustomerMembership[]
  plan: MembershipPlan | null
  vouchers: StoreMembershipVoucher[]
  counts: MembershipVoucherCounts
}

export type MembershipPayment = {
  provider: MembershipProvider
  reference: string
  token: string | null
  redirect_url: string | null
  invoice_id: string | null
  invoice_url: string | null
  manual: boolean
}

type RequestOptions = {
  method?: string
  body?: unknown
  auth?: boolean
  timeoutMs?: number
  revalidate?: number
  tags?: string[]
}

const AUTH_EXPIRED_MESSAGE =
  "Sesi Anda telah berakhir. Silakan masuk kembali ke akun Norda Anda."

// A "use server" module may only export async functions, so the auth-failure
// signal is an internal flag attached to a thrown error instead of an exported
// Error subclass.
const AUTH_ERROR_FLAG = "__membershipAuthError"

const isAuthFailureStatus = (status: number): boolean =>
  status === 401 || status === 403

/** Builds an internal error flagged as an auth failure (session expired). */
const createAuthError = (message?: string): Error => {
  const error = new Error(message || AUTH_EXPIRED_MESSAGE)
  ;(error as Error & Record<string, unknown>)[AUTH_ERROR_FLAG] = true
  return error
}

/** True when the error was produced by `createAuthError`. */
const isAuthError = (error: unknown): boolean =>
  Boolean(
    error &&
      typeof error === "object" &&
      (error as Record<string, unknown>)[AUTH_ERROR_FLAG] === true
  )

const safeJson = async (response: Response): Promise<any> => {
  const raw = await response.text().catch(() => "")
  if (!raw) {
    return null
  }
  try {
    return JSON.parse(raw)
  } catch {
    return { message: raw }
  }
}

/**
 * Single entry point for the custom membership endpoints. Adds the publishable
 * key, forwards the customer JWT when required, enforces a timeout, and always
 * parses the body safely.
 */
const membershipRequest = async <T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> => {
  const {
    method = "GET",
    body,
    auth = false,
    timeoutMs = 20000,
    revalidate,
    tags,
  } = options

  const headers: Record<string, string> = {
    "x-publishable-api-key": PUBLISHABLE_KEY,
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json"
  }

  if (auth) {
    const authHeaders = await getAuthHeaders()
    if ("authorization" in authHeaders) {
      headers["authorization"] = authHeaders.authorization
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${BACKEND_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
      signal: controller.signal,
      ...(revalidate !== undefined
        ? { next: { revalidate, ...(tags ? { tags } : {}) } }
        : {}),
      cache: revalidate !== undefined ? "force-cache" : "no-store",
    })

    const payload = await safeJson(response)

    if (!response.ok) {
      const backendMessage =
        typeof payload?.message === "string" ? payload.message : undefined

      if (isAuthFailureStatus(response.status)) {
        // Replace the raw backend "Unauthorized" with a clear, actionable
        // message; keep a specific backend message when it is already helpful.
        const friendly =
          backendMessage && !/^unauthorized$/i.test(backendMessage)
            ? backendMessage
            : undefined

        throw createAuthError(friendly)
      }

      throw new Error(
        backendMessage ||
          `Permintaan ke server gagal (status ${response.status}).`
      )
    }

    return payload as T
  } catch (error: any) {
    if (error?.name === "AbortError") {
      throw new Error("Server tidak merespons (timeout). Silakan coba lagi.")
    }
    if (
      error instanceof TypeError ||
      /fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(error?.message || "")
    ) {
      throw new Error(
        `Tidak dapat terhubung ke server (${BACKEND_URL}). Pastikan backend Medusa berjalan.`
      )
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

const EMPTY_COUNTS: MembershipVoucherCounts = {
  available: 0,
  used: 0,
  expired: 0,
  total: 0,
}

/** Public: active VIP plans with their benefits + bundled vouchers. */
export async function getMembershipPlans(): Promise<MembershipPlan[]> {
  try {
    const data = await membershipRequest<{ plans: MembershipPlan[] }>(
      "/store/membership/plans",
      { revalidate: 60 }
    )
    return data?.plans ?? []
  } catch {
    return []
  }
}

/** Signed-in customer snapshot: membership status + full voucher wallet. */
export async function getMyMembership(): Promise<MembershipSnapshot | null> {
  const authHeaders = await getAuthHeaders()

  if (!("authorization" in authHeaders)) {
    return null
  }

  try {
    const data = await membershipRequest<Partial<MembershipSnapshot>>(
      "/store/membership/me",
      { auth: true }
    )

    return {
      membership: data?.membership ?? null,
      memberships: data?.memberships ?? [],
      plan: data?.plan ?? null,
      vouchers: data?.vouchers ?? [],
      counts: data?.counts ?? EMPTY_COUNTS,
    }
  } catch {
    return null
  }
}

export type SubscribeResult = {
  success: boolean
  message?: string
  unauthorized?: boolean
  membership?: CustomerMembership
  plan?: MembershipPlan
  payment?: MembershipPayment
}

/** Starts a VIP purchase and returns the payment details to complete. */
export async function subscribeMembership(input: {
  planId?: string
  provider: MembershipProvider
}): Promise<SubscribeResult> {
  const authHeaders = await getAuthHeaders()

  if (!("authorization" in authHeaders)) {
    return {
      success: false,
      unauthorized: true,
      message: AUTH_EXPIRED_MESSAGE,
    }
  }

  try {
    const data = await membershipRequest<{
      membership: CustomerMembership
      plan: MembershipPlan
      payment: MembershipPayment
    }>("/store/membership/subscribe", {
      method: "POST",
      auth: true,
      body: { plan_id: input.planId, provider: input.provider },
    })

    const customerCacheTag = await getCacheTag("customers")
    if (customerCacheTag) {
      revalidateTag(customerCacheTag)
    }

    return {
      success: true,
      membership: data?.membership,
      plan: data?.plan,
      payment: data?.payment,
    }
  } catch (error: any) {
    return {
      success: false,
      unauthorized: isAuthError(error) || undefined,
      message: error?.message || "Gagal memulai pembelian membership.",
    }
  }
}

export type ConfirmResult = {
  success: boolean
  activated: boolean
  message?: string
  unauthorized?: boolean
  membership?: CustomerMembership
  vouchers?: StoreMembershipVoucher[]
  counts?: MembershipVoucherCounts
}

/** Verifies the payment for a pending membership and activates it when paid. */
export async function confirmMembership(input?: {
  membershipId?: string
  reference?: string
}): Promise<ConfirmResult> {
  const authHeaders = await getAuthHeaders()

  if (!("authorization" in authHeaders)) {
    return {
      success: false,
      activated: false,
      unauthorized: true,
      message: AUTH_EXPIRED_MESSAGE,
    }
  }

  try {
    const data = await membershipRequest<{
      membership?: CustomerMembership
      activated?: boolean
      message?: string
      vouchers?: StoreMembershipVoucher[]
      counts?: MembershipVoucherCounts
    }>("/store/membership/confirm", {
      method: "POST",
      auth: true,
      body: {
        membership_id: input?.membershipId,
        reference: input?.reference,
      },
    })

    if (data?.activated) {
      const customerCacheTag = await getCacheTag("customers")
      if (customerCacheTag) {
        revalidateTag(customerCacheTag)
      }
    }

    return {
      success: true,
      activated: Boolean(data?.activated),
      message: data?.message,
      membership: data?.membership,
      vouchers: data?.vouchers,
      counts: data?.counts,
    }
  } catch (error: any) {
    return {
      success: false,
      activated: false,
      unauthorized: isAuthError(error) || undefined,
      message: error?.message || "Gagal mengonfirmasi pembayaran membership.",
    }
  }
}

/**
 * Server-side guard for the cart's promo-code flow.
 *
 * Returns a blocking message when any of the given codes targets members only
 * and the current visitor has no active membership; otherwise `null` so the cart
 * proceeds. Failures to reach the guard never block checkout.
 */
export async function guardVoucherCodes(codes: string[]): Promise<string | null> {
  const list = codes.map((code) => code.trim()).filter(Boolean)

  if (list.length === 0) {
    return null
  }

  try {
    const result = await membershipRequest<{
      allowed?: boolean
      reason?: string | null
    }>("/store/membership/validate-voucher", {
      method: "POST",
      auth: true,
      timeoutMs: 8000,
      body: { codes: list },
    })

    if (result?.allowed === false) {
      return result.reason || "Voucher ini tidak dapat digunakan."
    }

    return null
  } catch {
    return null
  }
}
