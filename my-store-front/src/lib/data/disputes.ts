"use server"

import { getAuthHeaders } from "./cookies"
import type { OrderDispute, DisputeType, DisputeResolution } from "@lib/util/dispute"

/**
 * Storefront data layer for customer disputes (retur / refund / komplain / COD).
 *
 * Talks to the custom Medusa store endpoints with the customer JWT (httpOnly
 * cookie) and always degrades gracefully so the order detail page never crashes
 * when the backend is slow or unreachable.
 */

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  process.env.MEDUSA_BACKEND_URL ||
  "http://localhost:9000"

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export type DisputeEvidenceInput = {
  filename?: string
  mime_type?: string
  data_url: string
}

export type DisputeItemInput = {
  order_line_item_id?: string
  quantity?: number
}

export type CreateDisputeInput = {
  type: DisputeType
  resolution?: DisputeResolution
  reason_code?: string
  reason_detail?: string
  items?: DisputeItemInput[]
  evidence?: DisputeEvidenceInput[]
}

export type OrderDisputeListResult = {
  disputes: OrderDispute[]
  count: number
  is_cod: boolean
  /** Friendly message when the list could not be loaded (never a hard crash). */
  message?: string
}

export type CreateDisputeResult =
  | { success: true; dispute: OrderDispute }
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

const networkError = (message: string): string => message

/**
 * GET /store/orders/:id/disputes
 * Returns the signed-in customer's dispute history for one of their orders.
 */
export const listOrderDisputes = async (
  orderId: string
): Promise<OrderDisputeListResult> => {
  if (!orderId) {
    return { disputes: [], count: 0, is_cod: false, message: "Pesanan tidak ditemukan." }
  }

  const headers: Record<string, string> = {
    "x-publishable-api-key": PUBLISHABLE_KEY,
  }
  const authHeaders = await getAuthHeaders()
  if ("authorization" in authHeaders) {
    headers["authorization"] = authHeaders.authorization
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)

  try {
    const response = await fetch(`${BACKEND_URL}/store/orders/${orderId}/disputes`, {
      method: "GET",
      headers,
      credentials: "include",
      signal: controller.signal,
      cache: "no-store",
    })

    const payload = await safeJson(response)

    if (!response.ok) {
      return {
        disputes: [],
        count: 0,
        is_cod: false,
        message:
          (typeof payload?.message === "string" ? payload.message : null) ??
          "Riwayat pengajuan belum bisa diambil saat ini.",
      }
    }

    return {
      disputes: (payload?.disputes ?? []) as OrderDispute[],
      count: Number(payload?.count ?? 0),
      is_cod: Boolean(payload?.is_cod),
    }
  } catch {
    return {
      disputes: [],
      count: 0,
      is_cod: false,
      message: networkError(
        "Riwayat pengajuan belum bisa diambil saat ini. Coba lagi nanti."
      ),
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * POST /store/orders/:id/disputes
 * Opens a return / refund / complaint / COD dispute for the customer's order.
 */
export const createOrderDispute = async (
  orderId: string,
  input: CreateDisputeInput
): Promise<CreateDisputeResult> => {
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
  const timer = setTimeout(() => controller.abort(), 45000)

  try {
    const response = await fetch(`${BACKEND_URL}/store/orders/${orderId}/disputes`, {
      method: "POST",
      headers,
      credentials: "include",
      signal: controller.signal,
      cache: "no-store",
      body: JSON.stringify(input),
    })

    const payload = await safeJson(response)

    if (!response.ok) {
      if (response.status === 401) {
        return {
          success: false,
          requiresAuth: true,
          error:
            (typeof payload?.message === "string" ? payload.message : null) ??
            "Silakan masuk untuk mengajukan retur atau komplain.",
        }
      }

      return {
        success: false,
        error:
          (typeof payload?.message === "string" ? payload.message : null) ??
          "Pengajuan gagal dikirim. Silakan coba lagi.",
      }
    }

    return { success: true, dispute: payload?.dispute as OrderDispute }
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
