import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyReturnProcessed } from "../modules/email-notification/notifier"

/**
 * Sends a "return requested" email when a return request is confirmed.
 *
 * `order.return_requested` is emitted by `confirmReturnRequestWorkflow` and
 * `createAndCompleteReturnOrderWorkflow`. Idempotency is enforced per return +
 * stage through `order.metadata`.
 */
export default async function emailReturnRequestedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  await notifyReturnProcessed(container, {
    order_id: data.order_id,
    return_id: data.return_id,
    stage: "requested",
  })
}

export const config: SubscriberConfig = {
  event: "order.return_requested",
}
