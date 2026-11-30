"use server"

import { sdk } from "@lib/config"

import { getAuthHeaders } from "./cookies"

type XenditOrderResponse = {
  order_id?: string | null
}

/**
 * Resolves the Medusa order created for an Xendit payment session. The store API
 * route only returns an id, so the return page can redirect safely after the
 * customer comes back from the Xendit invoice page.
 */
export async function getXenditOrderBySession(
  sessionId: string
): Promise<string | null> {
  if (!sessionId) {
    return null
  }

  try {
    const headers = {
      ...(await getAuthHeaders()),
    }

    const response = await sdk.client.fetch<XenditOrderResponse>(
      "/store/xendit/order",
      {
        query: { session_id: sessionId },
        headers,
      }
    )

    return response?.order_id ?? null
  } catch {
    return null
  }
}
