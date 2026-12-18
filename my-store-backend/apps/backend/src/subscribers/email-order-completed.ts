import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyOrderCompleted } from "../modules/email-notification/notifier"

/**
 * Sends a "pesanan selesai" email when an order reaches the completed state.
 * Idempotency is enforced through `order.metadata`, so re-emitted events never
 * duplicate the email.
 */
export default async function emailOrderCompletedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await notifyOrderCompleted(container, data.id)
}

export const config: SubscriberConfig = {
  event: "order.completed",
}
