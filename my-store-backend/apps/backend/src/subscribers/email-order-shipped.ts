import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notifyOrderShipped } from "../modules/email-notification/notifier"

/**
 * Sends the "your order has shipped" email (with courier + tracking number)
 * when a fulfilment is created for an order.
 *
 * `order.fulfillment_created` is emitted by `createOrderFulfillmentWorkflow`,
 * the same flow used when an admin creates a shipment from the dashboard.
 * Idempotency is enforced per fulfilment through `order.metadata`, so retries
 * or partial shipments never duplicate an email.
 */
export default async function emailOrderShippedHandler({
  event: { data },
  container,
}: SubscriberArgs<{
  order_id: string
  fulfillment_id: string
  no_notification?: boolean
}>) {
  await notifyOrderShipped(container, {
    order_id: data.order_id,
    fulfillment_id: data.fulfillment_id,
    no_notification: data.no_notification,
  })
}

export const config: SubscriberConfig = {
  event: "order.fulfillment_created",
}
