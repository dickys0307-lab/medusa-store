import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyReturnProcessed } from "../modules/email-notification/notifier"

/**
 * Sends a "return received" email when the returned items are marked as
 * received by the merchant.
 *
 * `order.return_received` is emitted when an admin marks a return as received.
 * Idempotency is enforced per return + stage through `order.metadata`, so it
 * never duplicates the "requested" email.
 */
export default async function emailReturnReceivedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  await notifyReturnProcessed(container, {
    order_id: data.order_id,
    return_id: data.return_id,
    stage: "received",
  })
}

export const config: SubscriberConfig = {
  event: "order.return_received",
}
