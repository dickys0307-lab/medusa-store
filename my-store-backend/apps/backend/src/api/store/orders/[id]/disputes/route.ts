import type {
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { DISPUTE_MODULE } from "../../../../../modules/dispute"
import DisputeModuleService from "../../../../../modules/dispute/service"
import {
  ACTIVE_DISPUTE_STATUSES,
  DISPUTE_RESOLUTIONS,
  DISPUTE_TYPES,
  buildItemsSnapshot,
  canSubmitDispute,
  computeRefundableAmount,
  isCodOrder,
  resolveRequestedItems,
  toNumber,
  type DisputeType,
} from "../../../../../modules/dispute/helpers"
import { loadDisputeOrder } from "../../../../../modules/dispute/query"
import {
  saveDisputeEvidence,
  validateEvidence,
} from "../../../../../modules/dispute/evidence"
import { notifyDisputeUpdate } from "../../../../../modules/email-notification/notifier"

const evidenceSchema = z.object({
  filename: z.string().trim().max(200).optional(),
  mime_type: z.string().trim().max(100).optional(),
  data_url: z.string().min(1, "Bukti tidak boleh kosong."),
})

const itemSchema = z.object({
  order_line_item_id: z.string().trim().min(1).optional(),
  quantity: z.number().int().positive().optional(),
})

const createSchema = z.object({
  type: z.enum(DISPUTE_TYPES),
  resolution: z.enum(DISPUTE_RESOLUTIONS).optional(),
  reason_code: z.string().trim().max(64).optional(),
  reason_detail: z.string().trim().max(2000).optional(),
  items: z.array(itemSchema).max(50).optional(),
  evidence: z.array(evidenceSchema).max(10).optional(),
})

type CreateDisputeBody = z.infer<typeof createSchema>

const defaultResolution = (type: DisputeType, requested?: string) => {
  if (requested) {
    return requested
  }
  if (type === "return") {
    return "return_item"
  }
  if (type === "refund") {
    return "refund"
  }
  return null
}

const toDisplayId = (value: string | number | null | undefined): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }
  if (value != null) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/**
 * GET /store/orders/:id/disputes
 * Returns the signed-in customer's dispute history for one of their orders.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const customerId = (req as MedusaStoreRequest).auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({
      code: "unauthorized",
      message: "Silakan masuk untuk melihat pengajuan pada pesanan ini.",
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

  const service = req.scope.resolve<DisputeModuleService>(DISPUTE_MODULE)
  const disputes = await service.listOrderDisputes(
    { order_id: id },
    { order: { created_at: "DESC" }, take: 100 }
  )

  return res.json({
    disputes,
    count: disputes.length,
    is_cod: isCodOrder(order),
  })
}

/**
 * POST /store/orders/:id/disputes
 * Opens a return / refund / complaint / COD dispute for the customer's own order.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const customerId = (req as MedusaStoreRequest).auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({
      code: "unauthorized",
      message: "Silakan masuk untuk mengajukan retur atau komplain.",
    })
  }

  const parsed = createSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: parsed.error.issues.map((issue) => issue.message).join("; "),
    })
  }

  const body: CreateDisputeBody = parsed.data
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

  const eligibility = canSubmitDispute(body.type, order)
  if (!eligibility.ok) {
    return res.status(400).json({
      code: "dispute_not_allowed",
      message: eligibility.message,
    })
  }

  const service = req.scope.resolve<DisputeModuleService>(DISPUTE_MODULE)

  const existingActive = await service.listOrderDisputes(
    {
      order_id: id,
      type: body.type,
      status: ACTIVE_DISPUTE_STATUSES,
    },
    { take: 1 }
  )

  if (existingActive.length) {
    return res.status(409).json({
      code: "dispute_exists",
      message:
        "Sudah ada pengajuan dengan jenis yang sama yang sedang diproses untuk pesanan ini.",
    })
  }

  const allItems = buildItemsSnapshot(order)
  const resolved = resolveRequestedItems(body.items, allItems)
  if (!resolved.ok) {
    return res.status(400).json({
      code: "invalid_items",
      message: resolved.message,
    })
  }

  const evidenceInput = body.evidence ?? []
  const evidenceCheck = validateEvidence(evidenceInput)
  if (!evidenceCheck.ok) {
    return res.status(400).json({
      code: "invalid_evidence",
      message: evidenceCheck.message,
    })
  }

  const isCod = isCodOrder(order)
  const orderTotal = toNumber(order.total)
  const refundableAmount = computeRefundableAmount(resolved.items, orderTotal)

  const [dispute] = await service.createOrderDisputes([
    {
      order_id: id,
      customer_id: customerId,
      order_display_id: toDisplayId(order.display_id),
      currency_code: order.currency_code ?? "idr",
      type: body.type,
      status: "submitted",
      resolution: defaultResolution(body.type, body.resolution),
      reason_code: body.reason_code ?? null,
      reason_detail: body.reason_detail ?? null,
      items: resolved.items as unknown as Record<string, unknown>,
      evidence: null,
      is_cod: isCod,
      order_total: orderTotal,
      refundable_amount: refundableAmount,
    },
  ])

  let storedEvidence: Awaited<ReturnType<typeof saveDisputeEvidence>> = []
  if (evidenceInput.length) {
    storedEvidence = await saveDisputeEvidence(id, dispute.id, evidenceInput)
    await service.updateOrderDisputes([
      { id: dispute.id, evidence: storedEvidence as unknown as Record<string, unknown> },
    ])
  }

  const fresh = await service.retrieveOrderDispute(dispute.id)

  // Non-blocking: never let an SMTP failure break the customer's request.
  void notifyDisputeUpdate(req.scope, {
    order_id: id,
    dispute_id: dispute.id,
    stage: "submitted",
    type: String(dispute.type),
    resolution: (dispute.resolution as string | null) ?? null,
    is_cod: Boolean(dispute.is_cod),
    reason_detail: (dispute.reason_detail as string | null) ?? null,
    currency_code: String(dispute.currency_code ?? order.currency_code ?? "idr"),
  })

  return res.status(201).json({ dispute: fresh })
}
