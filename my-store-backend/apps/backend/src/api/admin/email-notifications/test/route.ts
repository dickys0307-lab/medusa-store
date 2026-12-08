import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import {
  notifyOrderPlaced,
  notifyOrderShipped,
  notifyPaymentCaptured,
  notifyRefundProcessed,
  notifyReturnProcessed,
  runAbandonedCartReminder,
  sendSampleNotification,
} from "../../../../modules/email-notification/notifier"

type TestBody = {
  /** Optional explicit type. Inferred from the provided id when omitted. */
  type?:
    | "sample"
    | "order_placed"
    | "payment_captured"
    | "order_shipped"
    | "return_processed"
    | "refund_processed"
    | "abandoned_cart"
  /** Override the destination address (e.g. send to yourself when demoing). */
  to?: string
  order_id?: string
  payment_id?: string
  cart_id?: string
  /** Used by the "order shipped" test (optional - resi may not exist yet). */
  fulfillment_id?: string
  /** Used by the "return processed" test (optional). */
  return_id?: string
  /** Return stage used by the "return processed" test. Defaults to "requested". */
  stage?: "requested" | "received"
  /** Bypass idempotency guards + the abandoned-cart delay. Defaults to true. */
  force?: boolean
  /** Override the abandoned-cart threshold (minutes). */
  delay_minutes?: number
}

/**
 * POST /admin/email-notifications/test
 *
 * Triggers a notification manually so the whole flow can be demoed straight
 * from the Admin dashboard. Behaviour is inferred from the provided ids:
 *   - order_id     -> re-send the "order placed" email
 *   - payment_id   -> re-send the "payment captured" email
 *   - cart_id      -> send the abandoned-cart reminder for that cart
 *   - (or nothing) -> send a sample email to verify SMTP + template
 *
 * An explicit `type` can also be provided for the lifecycle emails that share
 * ids: `order_shipped`, `return_processed` and `refund_processed`.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as TestBody
  const to = body.to?.trim() || undefined
  const force = body.force !== false

  const orderId = body.order_id?.trim()
  const paymentId = body.payment_id?.trim()
  const cartId = body.cart_id?.trim()
  const fulfillmentId = body.fulfillment_id?.trim()
  const returnId = body.return_id?.trim()

  if (body.type === "order_shipped") {
    if (!orderId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "order_id wajib diisi untuk menguji notifikasi pengiriman."
      )
    }
    const result = await notifyOrderShipped(
      req.scope,
      { order_id: orderId, fulfillment_id: fulfillmentId, no_notification: false },
      { force, overrideTo: to }
    )
    res.json({
      type: "order_shipped",
      order_id: orderId,
      fulfillment_id: fulfillmentId ?? null,
      ...result,
    })
    return
  }

  if (body.type === "return_processed") {
    if (!orderId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "order_id wajib diisi untuk menguji notifikasi retur."
      )
    }
    const result = await notifyReturnProcessed(
      req.scope,
      { order_id: orderId, return_id: returnId, stage: body.stage ?? "requested" },
      { force, overrideTo: to }
    )
    res.json({
      type: "return_processed",
      order_id: orderId,
      return_id: returnId ?? null,
      ...result,
    })
    return
  }

  if (body.type === "refund_processed") {
    if (!paymentId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "payment_id wajib diisi untuk menguji notifikasi refund."
      )
    }
    const result = await notifyRefundProcessed(req.scope, paymentId, {
      force,
      overrideTo: to,
    })
    res.json({ type: "refund_processed", payment_id: paymentId, ...result })
    return
  }

  if (orderId || body.type === "order_placed") {
    if (!orderId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "order_id wajib diisi untuk menguji notifikasi order."
      )
    }
    const result = await notifyOrderPlaced(req.scope, orderId, { force, overrideTo: to })
    res.json({ type: "order_placed", order_id: orderId, ...result })
    return
  }

  if (paymentId || body.type === "payment_captured") {
    if (!paymentId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "payment_id wajib diisi untuk menguji notifikasi pembayaran."
      )
    }
    const result = await notifyPaymentCaptured(req.scope, paymentId, {
      force,
      overrideTo: to,
    })
    res.json({ type: "payment_captured", payment_id: paymentId, ...result })
    return
  }

  if (cartId || body.type === "abandoned_cart") {
    const result = await runAbandonedCartReminder(req.scope, {
      cartId,
      force,
      overrideTo: to,
      delayMinutes:
        typeof body.delay_minutes === "number" && Number.isFinite(body.delay_minutes)
          ? body.delay_minutes
          : undefined,
    })
    res.json({ type: "abandoned_cart", cart_id: cartId ?? null, ...result })
    return
  }

  const result = await sendSampleNotification(req.scope, to)
  res.json({ type: "sample", ...result })
}
