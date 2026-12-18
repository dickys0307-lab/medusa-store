import type {
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"

import {
  deriveOrderStage,
  type CustomerOrderStage,
} from "../../../../../modules/dispute/helpers"
import { loadDisputeOrder } from "../../../../../modules/dispute/query"

/**
 * A customer may only self-cancel while the order is still awaiting payment or
 * freshly paid and not yet handed to a courier. Anything shipped, completed,
 * canceled or refunded is rejected.
 */
const CANCELLABLE_STAGES: CustomerOrderStage[] = ["to_pay", "processing"]

const isCancellableStage = (stage: CustomerOrderStage): boolean =>
  CANCELLABLE_STAGES.includes(stage)

const rejectionMessage = (stage: CustomerOrderStage): string => {
  switch (stage) {
    case "shipped":
      return "Pesanan sudah dikirim sehingga tidak dapat dibatalkan. Silakan ajukan retur/komplain setelah paket diterima."
    case "completed":
      return "Pesanan sudah selesai sehingga tidak dapat dibatalkan."
    case "canceled":
      return "Pesanan ini sudah dibatalkan."
    case "refunded":
      return "Pesanan ini sudah dalam proses pengembalian dana."
    default:
      return "Pesanan tidak dapat dibatalkan pada status ini."
  }
}

/**
 * POST /store/orders/:id/cancel
 *
 * Lets the signed-in owner cancel their own order while it is still awaiting
 * payment or being processed. The current status is re-validated against the
 * database before running the core cancel-order workflow, which releases stock
 * reservations, cancels uncaptured payments, refunds captured payments and
 * persists the canceled status (the same flow the admin dashboard uses).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const customerId = (req as MedusaStoreRequest).auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({
      code: "unauthorized",
      message: "Silakan masuk untuk membatalkan pesanan.",
    })
  }

  const order = await loadDisputeOrder(req.scope, id)

  if (!order) {
    return res.status(404).json({
      code: "order_not_found",
      message: "Pesanan tidak ditemukan.",
    })
  }

  if (order.customer_id && order.customer_id !== customerId) {
    return res.status(403).json({
      code: "order_forbidden",
      message: "Pesanan ini bukan milik akun Anda.",
    })
  }

  const stage = deriveOrderStage(order)

  if (!isCancellableStage(stage)) {
    return res.status(409).json({
      code:
        stage === "canceled" ? "order_already_canceled" : "order_not_cancelable",
      message: rejectionMessage(stage),
    })
  }

  try {
    await cancelOrderWorkflow(req.scope).run({
      input: { order_id: id, canceled_by: customerId },
    })
  } catch (error: unknown) {
    // The workflow re-validates the order and throws a MedusaError when the
    // cancel is no longer allowed (e.g. an in-flight fulfilment). The raw
    // message is logged for admins; the customer gets a friendly note.
    console.warn("[order-cancel] workflow failed", {
      order_id: id,
      customer_id: customerId,
      code: error instanceof MedusaError ? error.code : "unknown",
      message: error instanceof Error ? error.message : "Unknown error",
    })

    return res.status(409).json({
      code: "order_cancel_failed",
      message:
        "Pesanan tidak dapat dibatalkan saat ini karena sudah mulai diproses. Silakan hubungi tim kami untuk bantuan.",
    })
  }

  const fresh = await loadDisputeOrder(req.scope, id)

  return res.json({ order: fresh ?? order, canceled: true })
}
