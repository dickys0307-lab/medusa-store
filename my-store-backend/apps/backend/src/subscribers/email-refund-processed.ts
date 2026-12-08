import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyRefundProcessed } from "../modules/email-notification/notifier"

/**
 * Sends a "refund processed" email when a payment is refunded.
 *
 * `payment.refunded` is emitted by `refundPaymentWorkflow` with the payment id;
 * the order is resolved through the `order_payment_collection` link. Idempotency
 * is enforced per refund through `order.metadata`, so re-emitted events never
 * duplicate the email.
 */
export default async function emailRefundProcessedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await notifyRefundProcessed(container, data.id)
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
}
