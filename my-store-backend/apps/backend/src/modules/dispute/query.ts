import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import type { DisputeOrderLike } from "./helpers"

/**
 * Order fields required to evaluate dispute eligibility (stage, payment, COD)
 * and to build the item snapshot / refund ceiling.
 */
export const DISPUTE_ORDER_FIELDS = [
  "id",
  "display_id",
  "customer_id",
  "currency_code",
  "status",
  "payment_status",
  "fulfillment_status",
  "total",
  "metadata",
  "items.id",
  "items.product_title",
  "items.title",
  "items.variant_title",
  "items.quantity",
  "items.unit_price",
  "items.total",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "payment_collections.status",
  "payment_collections.captured_amount",
  "payment_collections.authorized_amount",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.captured_at",
  "payment_collections.payments.captured_amount",
  "payment_collections.payments.authorized_amount",
]

/** Core fields kept as a fallback when a relation cannot be expanded. */
const CORE_FIELDS = [
  "id",
  "display_id",
  "customer_id",
  "currency_code",
  "status",
  "payment_status",
  "fulfillment_status",
  "total",
  "metadata",
  "items.id",
  "items.product_title",
  "items.title",
  "items.variant_title",
  "items.quantity",
  "items.unit_price",
  "items.total",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
]

interface QueryGraph {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data?: DisputeOrderLike[] }>
}

/**
 * Loads an order with everything the dispute rules need. Falls back to a
 * narrower field set so a single un-expandable relation never breaks the route.
 */
export const loadDisputeOrder = async (
  container: MedusaContainer,
  id: string
): Promise<DisputeOrderLike | undefined> => {
  const query = container.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)

  try {
    const { data } = await query.graph({
      entity: "order",
      fields: DISPUTE_ORDER_FIELDS,
      filters: { id },
    })
    if (data?.[0]) {
      return data[0]
    }
  } catch {
    // fall through to the core field set
  }

  try {
    const { data } = await query.graph({
      entity: "order",
      fields: CORE_FIELDS,
      filters: { id },
    })
    return data?.[0]
  } catch {
    return undefined
  }
}
