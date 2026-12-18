import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyOrderCanceled } from "../modules/email-notification/notifier"

/**
 * Sends a "pesanan dibatalkan" email whenever an order is canceled - both the
 * customer self-service cancel (`POST /store/orders/:id/cancel`) and the admin
 * dashboard cancel emit `order.canceled`. Idempotency is enforced through
 * `order.metadata`, so re-emitted events never duplicate the email.
 */
export default async function emailOrderCanceledHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await notifyOrderCanceled(container, data.id)
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}
