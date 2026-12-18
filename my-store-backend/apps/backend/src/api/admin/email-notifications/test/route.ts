import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { DISPUTE_MODULE } from "../../../../modules/dispute"
import DisputeModuleService from "../../../../modules/dispute/service"
import { notifyDisputeUpdate } from "../../../../modules/email-notification/notifier"
import type { DisputeEmailStage } from "../../../../modules/email-notification/templates"
import {
  notifyOrderCanceled,
  notifyOrderCompleted,
  notifyOrderPlaced,
  notifyOrderShipped,
  notifyPaymentCaptured,
  notifyRefundProcessed,
  notifyReturnProcessed,
  sendSampleNotification,
} from "../../../../modules/email-notification/notifier"

/** Maps a dispute test trigger to the internal dispute stage it renders. */
const DISPUTE_TRIGGER_STAGE: Record<string, DisputeEmailStage> = {
  dispute_submitted: "submitted",
  dispute_under_review: "under_review",
  dispute_approved: "approved",
  dispute_rejected: "rejected",
  dispute_received: "received",
}

type TestBody = {
  /** Optional explicit type. Inferred from the provided id when omitted. */
  type?:
    | "sample"
    | "order_placed"
    | "payment_captured"
    | "order_shipped"
    | "order_canceled"
    | "order_completed"
    | "return_processed"
    | "refund_processed"
    | "dispute_submitted"
    | "dispute_under_review"
    | "dispute_approved"
    | "dispute_rejected"
    | "dispute_received"
  /** Override the destination address (e.g. send to yourself when demoing). */
  to?: string
  order_id?: string
  payment_id?: string
  /** Used by the dispute stage tests (e.g. `dis_01H...`). */
  dispute_id?: string
  /** Used by the "order shipped" test (optional - resi may not exist yet). */
  fulfillment_id?: string
  /** Used by the "return processed" test (optional). */
  return_id?: string
  /** Return stage used by the "return processed" test. Defaults to "requested". */
  stage?: "requested" | "received"
  /** Bypass the idempotency guards. Defaults to true. */
  force?: boolean
}

/**
 * POST /admin/email-notifications/test
 *
 * Triggers a notification manually so the whole flow can be demoed straight
 * from the Admin dashboard. Behaviour is inferred from the provided ids:
 *   - order_id     -> re-send the "order placed" email
 *   - payment_id   -> re-send the "payment captured" email
 *   - (or nothing) -> send a sample email to verify SMTP + template
 *
 * An explicit `type` can also be provided for the lifecycle emails that share
 * ids: `order_shipped`, `order_canceled`, `order_completed`,
 * `return_processed` and `refund_processed`.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as TestBody
  const to = body.to?.trim() || undefined
  const force = body.force !== false

  const orderId = body.order_id?.trim()
  const paymentId = body.payment_id?.trim()
  const disputeId = body.dispute_id?.trim()
  const fulfillmentId = body.fulfillment_id?.trim()
  const returnId = body.return_id?.trim()

  if (body.type && body.type in DISPUTE_TRIGGER_STAGE) {
    if (!disputeId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "dispute_id wajib diisi untuk menguji notifikasi pengajuan retur/komplain."
      )
    }

    const service = req.scope.resolve<DisputeModuleService>(DISPUTE_MODULE)
    let dispute
    try {
      dispute = await service.retrieveOrderDispute(disputeId)
    } catch {
      dispute = null
    }

    if (!dispute) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Pengajuan retur/komplain tidak ditemukan."
      )
    }

    const result = await notifyDisputeUpdate(
      req.scope,
      {
        order_id: String(dispute.order_id),
        dispute_id: disputeId,
        stage: DISPUTE_TRIGGER_STAGE[body.type],
        type: String(dispute.type),
        resolution: (dispute.resolution as string | null) ?? null,
        is_cod: Boolean(dispute.is_cod),
        reason_detail: (dispute.reason_detail as string | null) ?? null,
        admin_note: (dispute.admin_note as string | null) ?? null,
        rejection_reason: (dispute.rejection_reason as string | null) ?? null,
        refund_amount: (dispute.refund_amount as number | null) ?? null,
        refund_method: (dispute.refund_method as string | null) ?? null,
        refund_bank_name: (dispute.refund_bank_name as string | null) ?? null,
        refund_account_number:
          (dispute.refund_account_number as string | null) ?? null,
        refund_account_holder:
          (dispute.refund_account_holder as string | null) ?? null,
        currency_code: String(dispute.currency_code ?? "idr"),
      },
      { force, overrideTo: to }
    )
    res.json({ type: body.type, dispute_id: disputeId, ...result })
    return
  }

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

  if (body.type === "order_canceled") {
    if (!orderId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "order_id wajib diisi untuk menguji notifikasi pembatalan."
      )
    }
    const result = await notifyOrderCanceled(req.scope, orderId, {
      force,
      overrideTo: to,
    })
    res.json({ type: "order_canceled", order_id: orderId, ...result })
    return
  }

  if (body.type === "order_completed") {
    if (!orderId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "order_id wajib diisi untuk menguji notifikasi pesanan selesai."
      )
    }
    const result = await notifyOrderCompleted(req.scope, orderId, {
      force,
      overrideTo: to,
    })
    res.json({ type: "order_completed", order_id: orderId, ...result })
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

  const result = await sendSampleNotification(req.scope, to)
  res.json({ type: "sample", ...result })
}
