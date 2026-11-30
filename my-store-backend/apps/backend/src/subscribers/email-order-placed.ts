import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyOrderPlaced } from "../modules/email-notification/notifier"

/**
 * Sends the "order received / awaiting payment" email as soon as a new order
 * is placed. Runs alongside the existing `order-placed.ts` (membership voucher)
 * subscriber - Medusa allows multiple subscribers per event, so the two never
 * conflict. Idempotency is enforced through `order.metadata`.
 */
export default async function emailOrderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await notifyOrderPlaced(container, data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
