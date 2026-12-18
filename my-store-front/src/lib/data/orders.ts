"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { getAuthHeaders } from "./cookies"
import { HttpTypes } from "@medusajs/types"

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  process.env.MEDUSA_BACKEND_URL ||
  "http://localhost:9000"

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export type CancelOrderResult =
  | { success: true; order: HttpTypes.StoreOrder }
  | { success: false; error: string; requiresAuth?: boolean }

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
 * POST /store/orders/:id/cancel
 *
 * Lets the signed-in customer cancel their own order while it is still awaiting
 * payment or being processed. The backend re-validates the live status and runs
 * the core cancel-order workflow (stock release + payment/refund + persisted
 * `canceled` status), so the change survives a refresh or a new session.
 */
export const cancelOrder = async (
  orderId: string
): Promise<CancelOrderResult> => {
  if (!orderId) {
    return { success: false, error: "Pesanan tidak ditemukan." }
  }

  const headers: Record<string, string> = {
    "x-publishable-api-key": PUBLISHABLE_KEY,
    "Content-Type": "application/json",
  }
  const authHeaders = await getAuthHeaders()
  if ("authorization" in authHeaders) {
    headers["authorization"] = authHeaders.authorization
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)

  try {
    const response = await fetch(`${BACKEND_URL}/store/orders/${orderId}/cancel`, {
      method: "POST",
      headers,
      credentials: "include",
      signal: controller.signal,
      cache: "no-store",
    })

    const payload = await safeJson(response)

    if (!response.ok) {
      if (response.status === 401) {
        return {
          success: false,
          requiresAuth: true,
          error:
            (typeof payload?.message === "string" ? payload.message : null) ??
            "Silakan masuk untuk membatalkan pesanan.",
        }
      }

      return {
        success: false,
        error:
          (typeof payload?.message === "string" ? payload.message : null) ??
          "Pesanan tidak dapat dibatalkan. Silakan coba lagi.",
      }
    }

    return { success: true, order: payload?.order as HttpTypes.StoreOrder }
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

export const retrieveOrder = async (id: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!("authorization" in headers)) {
    return null
  }

  return sdk.client
    .fetch<HttpTypes.StoreOrderResponse>(`/store/orders/${id}`, {
      method: "GET",
      query: {
        fields:
          "*payment_collections.payments,*fulfillments,*items,*items.metadata,*items.variant,*items.variant.options,*items.product",
      },
      headers,
      // Always read the live order so admin changes (payment, fulfillment,
      // status) show up on refresh without waiting for a cache window.
      cache: "no-store",
    })
    .then(({ order }) => order ?? null)
    .catch((err) => {
      medusaError(err)
    })
}

export const listOrders = async (
  limit: number = 10,
  offset: number = 0,
  filters?: Record<string, any>
) => {
  const authHeaders = await getAuthHeaders()

  if (!("authorization" in authHeaders)) {
    return null
  }

  return sdk.store.order
    .list(
      {
        limit,
        offset,
        order: "-created_at",
        fields:
          "*payment_collections.payments,*fulfillments,*items,*items.metadata,*items.variant,*items.variant.options,*items.product",
        ...filters,
      },
      { Authorization: authHeaders.authorization }
    )
    .then(({ orders }) => orders ?? [])
    .catch((err) => {
      console.error("listOrders failed:", err?.message ?? err)
      return null
    })
}

export const createTransferRequest = async (
  state: {
    success: boolean
    error: string | null
    order: HttpTypes.StoreOrder | null
  },
  formData: FormData
): Promise<{
  success: boolean
  error: string | null
  order: HttpTypes.StoreOrder | null
}> => {
  const id = formData.get("order_id") as string

  if (!id) {
    return { success: false, error: "Order ID is required", order: null }
  }

  const headers = await getAuthHeaders()

  return await sdk.store.order
    .requestTransfer(
      id,
      {},
      {
        fields: "id, email",
      },
      headers
    )
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))
}

export const acceptTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  return await sdk.store.order
    .acceptTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))
}

export const declineTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  return await sdk.store.order
    .declineTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))
}
