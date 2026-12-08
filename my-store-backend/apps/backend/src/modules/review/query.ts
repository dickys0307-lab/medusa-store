import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import type { ReviewOrderLike } from "./helpers"

/**
 * Order fields required to evaluate review eligibility (completed stage) and to
 * build the per-item eligible-product list for the order detail page.
 */
export const REVIEW_ORDER_FIELDS = [
  "id",
  "display_id",
  "customer_id",
  "status",
  "fulfillment_status",
  "items.id",
  "items.product_id",
  "items.variant_id",
  "items.product_title",
  "items.title",
  "items.variant_title",
  "items.thumbnail",
  "items.quantity",
  "customer.id",
  "customer.first_name",
  "customer.last_name",
  "customer.email",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
]

/** Core fields kept as a fallback when the customer relation cannot expand. */
const CORE_FIELDS = [
  "id",
  "display_id",
  "customer_id",
  "status",
  "fulfillment_status",
  "items.id",
  "items.product_id",
  "items.variant_id",
  "items.product_title",
  "items.title",
  "items.variant_title",
  "items.thumbnail",
  "items.quantity",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
]

interface QueryGraph {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data?: ReviewOrderLike[] }>
}

/**
 * Loads an order with everything the review rules need. Falls back to a
 * narrower field set so a single un-expandable relation never breaks the route.
 */
export const loadReviewOrder = async (
  container: MedusaContainer,
  id: string
): Promise<ReviewOrderLike | undefined> => {
  const query = container.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)

  try {
    const { data } = await query.graph({
      entity: "order",
      fields: REVIEW_ORDER_FIELDS,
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
