"use server"

import { sdk } from "@lib/config"
import {
  EMPTY_ORDER_TRACKING,
  type OrderTrackingResult,
} from "@lib/util/order-tracking"
import { getAuthHeaders } from "./cookies"

/**
 * Fetches the (server-side) tracking proxy for one of the signed-in customer's
 * orders. Any failure degrades gracefully to an empty result with a friendly
 * message so the order page never crashes on a courier/RajaOngkir hiccup.
 */
export const getOrderTracking = async (
  orderId: string
): Promise<OrderTrackingResult> => {
  if (!orderId) {
    return { ...EMPTY_ORDER_TRACKING, message: "Pesanan tidak ditemukan." }
  }

  try {
    const headers = {
      ...(await getAuthHeaders()),
    }

    const result = await sdk.client.fetch<OrderTrackingResult>(
      `/store/orders/${orderId}/tracking`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      }
    )

    return { ...EMPTY_ORDER_TRACKING, ...result }
  } catch {
    return {
      ...EMPTY_ORDER_TRACKING,
      message: "Status pelacakan belum bisa diambil saat ini. Coba lagi nanti.",
    }
  }
}
