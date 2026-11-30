import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyPaymentCaptured } from "../modules/email-notification/notifier"

/**
 * Sends the "payment successful" email when a payment is captured.
 *
 * `payment.captured` is emitted by the capture-payment workflow, which is the
 * same path the Midtrans/Xendit webhooks trigger once a transaction is marked
 * paid (`settlement`/`capture`). Idempotency is enforced through
 * `order.metadata` so a duplicated webhook never sends two emails.
 */
export default async function emailPaymentCapturedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await notifyPaymentCaptured(container, data.id)
}

export const config: SubscriberConfig = {
  event: "payment.captured",
}
