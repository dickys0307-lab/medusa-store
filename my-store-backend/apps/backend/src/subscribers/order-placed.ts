import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { markVouchersUsed } from "../modules/membership/activation"

/**
 * When an order is placed, marks any VIP vouchers whose promo code was applied
 * to that order as "used" so they cannot be redeemed twice.
 */
export default async function orderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  try {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "customer_id", "promotions.code"],
      filters: { id: data.id },
    })

    const order = orders?.[0]

    if (!order?.customer_id) {
      return
    }

    const codes = (order.promotions ?? [])
      .map((promotion: { code?: string | null }) => promotion?.code)
      .filter((code: string | null | undefined): code is string => Boolean(code))

    if (codes.length === 0) {
      return
    }

    const used = await markVouchersUsed(container, order.customer_id, codes)

    if (used > 0) {
      logger.info(
        `[membership] Marked ${used} VIP voucher(s) as used for order ${data.id}.`
      )
    }
  } catch (error) {
    logger.warn(
      `[membership] Could not reconcile vouchers for order ${data.id}: ${
        (error as Error)?.message
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
