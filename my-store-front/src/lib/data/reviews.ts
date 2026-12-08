"use server"

import { getAuthHeaders } from "./cookies"
import type {
  OrderReviewState,
  ProductReview,
  ReviewSort,
  ReviewSummary,
} from "@lib/util/review"

/**
 * Storefront data layer for product reviews & ratings.
 *
 * Talks to the custom Medusa store endpoints with the customer JWT (httpOnly
 * cookie) and always degrades gracefully so the product / order detail pages
 * never crash when the backend is slow or unreachable.
 */

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  process.env.MEDUSA_BACKEND_URL ||
  "http://localhost:9000"

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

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

const buildHeaders = async (
  json = false
): Promise<Record<string, string>> => {
  const headers: Record<string, string> = {
    "x-publishable-api-key": PUBLISHABLE_KEY,
  }
  if (json) {
    headers["Content-Type"] = "application/json"
  }
  const authHeaders = await getAuthHeaders()
  if ("authorization" in authHeaders) {
    headers["authorization"] = authHeaders.authorization
  }
  return headers
}

export type ProductReviewsInput = {
  sort?: ReviewSort
  page?: number
  limit?: number
}

export type ProductReviewsResult = {
  summary: ReviewSummary
  reviews: ProductReview[]
  count: number
  page: number
  limit: number
  has_more: boolean
  /** Friendly message when the list could not be loaded (never a hard crash). */
  message?: string
}

const EMPTY_SUMMARY: ReviewSummary = {
  average_rating: 0,
  total_reviews: 0,
  distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
}

/**
 * GET /store/products/:id/reviews
 * Public listing of a product's visible (published) reviews + rating summary.
 */
export const getProductReviews = async (
  productId: string,
  input: ProductReviewsInput = {}
): Promise<ProductReviewsResult> => {
  const page = input.page && input.page > 0 ? input.page : 1
  const limit = input.limit && input.limit > 0 ? input.limit : 10
  const sort = input.sort ?? "newest"

  if (!productId) {
    return {
      summary: EMPTY_SUMMARY,
      reviews: [],
      count: 0,
      page,
      limit,
      has_more: false,
      message: "Produk tidak ditemukan.",
    }
  }

  const headers = await buildHeaders()
  const params = new URLSearchParams({
    sort,
    page: String(page),
    limit: String(limit),
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)

  try {
    const response = await fetch(
      `${BACKEND_URL}/store/products/${productId}/reviews?${params.toString()}`,
      {
        method: "GET",
        headers,
        credentials: "include",
        signal: controller.signal,
        cache: "no-store",
      }
    )

    const payload = await safeJson(response)

    if (!response.ok) {
      return {
        summary: EMPTY_SUMMARY,
        reviews: [],
        count: 0,
        page,
        limit,
        has_more: false,
        message:
          (typeof payload?.message === "string" ? payload.message : null) ??
          "Ulasan belum bisa diambil saat ini.",
      }
    }

    return {
      summary: (payload?.summary ?? EMPTY_SUMMARY) as ReviewSummary,
      reviews: (payload?.reviews ?? []) as ProductReview[],
      count: Number(payload?.count ?? 0),
      page: Number(payload?.page ?? page),
      limit: Number(payload?.limit ?? limit),
      has_more: Boolean(payload?.has_more),
    }
  } catch {
    return {
      summary: EMPTY_SUMMARY,
      reviews: [],
      count: 0,
      page,
      limit,
      has_more: false,
      message: "Ulasan belum bisa diambil saat ini. Coba lagi nanti.",
    }
  } finally {
    clearTimeout(timer)
  }
}

export type OrderReviewStateResult = {
  state: OrderReviewState | null
  message?: string
}

/**
 * GET /store/orders/:id/reviews
 * Per-item review eligibility for one of the signed-in customer's orders.
 */
export const getOrderReviewState = async (
  orderId: string
): Promise<OrderReviewStateResult> => {
  if (!orderId) {
    return { state: null, message: "Pesanan tidak ditemukan." }
  }

  const headers = await buildHeaders()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)

  try {
    const response = await fetch(
      `${BACKEND_URL}/store/orders/${orderId}/reviews`,
      {
        method: "GET",
        headers,
        credentials: "include",
        signal: controller.signal,
        cache: "no-store",
      }
    )

    const payload = await safeJson(response)

    if (!response.ok) {
      return {
        state: null,
        message:
          (typeof payload?.message === "string" ? payload.message : null) ??
          "Status ulasan belum bisa diambil saat ini.",
      }
    }

    return {
      state: {
        order_id: String(payload?.order_id ?? orderId),
        is_completed: Boolean(payload?.is_completed),
        order_status: (payload?.order_status ?? null) as string | null,
        fulfillment_status: (payload?.fulfillment_status ?? null) as
          | string
          | null,
        items: (payload?.items ?? []) as OrderReviewState["items"],
      },
    }
  } catch {
    return {
      state: null,
      message: "Status ulasan belum bisa diambil saat ini. Coba lagi nanti.",
    }
  } finally {
    clearTimeout(timer)
  }
}

export type SubmitReviewInput = {
  product_id: string
  variant_id?: string | null
  rating: number
  title?: string | null
  comment: string
}

export type SubmitReviewResult =
  | { success: true; review: ProductReview }
  | { success: false; error: string; requiresAuth?: boolean }

/**
 * POST /store/orders/:id/reviews
 * Creates (or updates) the customer's review for a purchased product.
 */
export const submitOrderReview = async (
  orderId: string,
  input: SubmitReviewInput
): Promise<SubmitReviewResult> => {
  if (!orderId) {
    return { success: false, error: "Pesanan tidak ditemukan." }
  }

  const headers = await buildHeaders(true)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)

  try {
    const response = await fetch(
      `${BACKEND_URL}/store/orders/${orderId}/reviews`,
      {
        method: "POST",
        headers,
        credentials: "include",
        signal: controller.signal,
        cache: "no-store",
        body: JSON.stringify(input),
      }
    )

    const payload = await safeJson(response)

    if (!response.ok) {
      if (response.status === 401) {
        return {
          success: false,
          requiresAuth: true,
          error:
            (typeof payload?.message === "string" ? payload.message : null) ??
            "Silakan masuk untuk mengirim ulasan.",
        }
      }

      return {
        success: false,
        error:
          (typeof payload?.message === "string" ? payload.message : null) ??
          "Ulasan gagal dikirim. Silakan coba lagi.",
      }
    }

    return { success: true, review: payload?.review as ProductReview }
  } catch (error: any) {
    if (error?.name === "AbortError") {
      return { success: false, error: "Server tidak merespons (timeout). Coba lagi." }
    }
    return {
      success: false,
      error: `Tidak dapat terhubung ke server (${BACKEND_URL}). Pastikan backend Medusa berjalan.`,
    }
  } finally {
    clearTimeout(timer)
  }
}
