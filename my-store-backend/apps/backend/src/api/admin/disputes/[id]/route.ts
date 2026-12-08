import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { DISPUTE_MODULE } from "../../../../modules/dispute"
import DisputeModuleService from "../../../../modules/dispute/service"
import { deriveOrderStage, isCodOrder } from "../../../../modules/dispute/helpers"
import { loadDisputeOrder } from "../../../../modules/dispute/query"

/**
 * GET /admin/disputes/:id
 * Full detail of a single dispute plus a light snapshot of the related order
 * (stage, payment method, totals) so the reviewer has the full context.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const service = req.scope.resolve<DisputeModuleService>(DISPUTE_MODULE)

  let dispute
  try {
    dispute = await service.retrieveOrderDispute(id)
  } catch {
    dispute = null
  }

  if (!dispute) {
    return res.status(404).json({
      code: "dispute_not_found",
      message: "Pengajuan tidak ditemukan.",
    })
  }

  const order = await loadDisputeOrder(req.scope, String(dispute.order_id))

  const orderSummary = order
    ? {
        id: order.id,
        display_id: order.display_id ?? null,
        status: order.status ?? null,
        stage: deriveOrderStage(order),
        is_cod: isCodOrder(order),
        currency_code: order.currency_code ?? null,
        total: order.total ?? null,
      }
    : null

  res.json({ dispute, order: orderSummary })
}
