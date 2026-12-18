import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { DISPUTE_MODULE } from "../../../../../modules/dispute"
import DisputeModuleService from "../../../../../modules/dispute/service"
import {
  REFUND_METHODS,
  STATUS_TRANSITIONS,
  canTransition,
  toNumber,
  type DisputeStatus,
} from "../../../../../modules/dispute/helpers"
import { notifyDisputeUpdate } from "../../../../../modules/email-notification/notifier"
import type { DisputeEmailStage } from "../../../../../modules/email-notification/templates"

const ACTIONS = [
  "start_review",
  "approve",
  "reject",
  "mark_returning",
  "mark_received",
  "record_refund",
  "resolve",
] as const
type ReviewAction = (typeof ACTIONS)[number]

const ACTION_STATUS: Record<ReviewAction, DisputeStatus> = {
  start_review: "under_review",
  approve: "approved",
  reject: "rejected",
  mark_returning: "item_returning",
  mark_received: "received",
  record_refund: "refund_recorded",
  resolve: "resolved",
}

const reviewSchema = z.object({
  action: z.enum(ACTIONS),
  admin_note: z.string().trim().max(2000).optional(),
  rejection_reason: z.string().trim().max(2000).optional(),
  refund_amount: z.number().finite().nonnegative().optional(),
  refund_method: z.enum(REFUND_METHODS).optional(),
  refund_bank_name: z.string().trim().max(120).optional(),
  refund_account_number: z.string().trim().max(60).optional(),
  refund_account_holder: z.string().trim().max(120).optional(),
  refund_reference: z.string().trim().max(200).optional(),
  refund_note: z.string().trim().max(2000).optional(),
})

type AdminRequestLike = MedusaRequest & {
  auth_context?: { actor_id?: string }
}

/**
 * PATCH /admin/disputes/:id/review
 * Advances a dispute through its lifecycle, records an admin decision and,
 * when applicable, records the refund (with an explicit COD path that never
 * pretends an online payment was captured).
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const adminId = (req as AdminRequestLike).auth_context?.actor_id ?? null

  const parsed = reviewSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: parsed.error.issues.map((issue) => issue.message).join("; "),
    })
  }

  const body = parsed.data
  const nextStatus = ACTION_STATUS[body.action]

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

  const currentStatus = String(dispute.status)
  if (!canTransition(currentStatus, nextStatus)) {
    const allowed = STATUS_TRANSITIONS[currentStatus as DisputeStatus] ?? []
    return res.status(400).json({
      code: "invalid_transition",
      message: `Status tidak dapat berpindah dari "${currentStatus}" ke "${nextStatus}".${
        allowed.length ? ` Transisi yang valid: ${allowed.join(", ")}.` : ""
      }`,
    })
  }

  const update: Record<string, unknown> = {
    status: nextStatus,
    reviewed_by: adminId,
    reviewed_at: new Date(),
  }

  if (body.admin_note) {
    update.admin_note = body.admin_note
  }

  if (body.action === "reject") {
    const reason = (body.rejection_reason ?? "").trim()
    if (!reason) {
      return res.status(400).json({
        code: "rejection_reason_required",
        message: "Alasan penolakan wajib diisi.",
      })
    }
    update.rejection_reason = reason
  }

  if (body.action === "record_refund") {
    const amount = toNumber(body.refund_amount)
    if (amount <= 0) {
      return res.status(400).json({
        code: "refund_amount_required",
        message: "Nominal refund wajib diisi dan lebih besar dari 0.",
      })
    }

    const ceiling = toNumber(dispute.refundable_amount) || toNumber(dispute.order_total)
    if (ceiling > 0 && amount > ceiling) {
      return res.status(400).json({
        code: "refund_amount_exceeds",
        message: `Nominal refund tidak boleh melebihi nilai yang dapat dikembalikan (${ceiling}).`,
      })
    }

    update.refund_amount = amount
    update.refund_method = body.refund_method ?? "bank_transfer"
    update.refund_bank_name = body.refund_bank_name ?? null
    update.refund_account_number = body.refund_account_number ?? null
    update.refund_account_holder = body.refund_account_holder ?? null
    update.refund_reference = body.refund_reference ?? null
    update.refund_note = body.refund_note ?? null
    // Refunds are settled via manual bank transfer, so recording one always
    // captures the destination bank account alongside the amount.
    update.refund_status = "recorded"
  }

  if (nextStatus === "resolved") {
    update.resolved_at = new Date()
  }

  await service.updateOrderDisputes([{ id, ...update }])

  const fresh = await service.retrieveOrderDispute(id)

  // Non-blocking customer notification for the new stage.
  void notifyDisputeUpdate(req.scope, {
    order_id: String(dispute.order_id),
    dispute_id: id,
    stage: nextStatus as DisputeEmailStage,
    type: String(dispute.type),
    resolution: (dispute.resolution as string | null) ?? null,
    is_cod: Boolean(dispute.is_cod),
    reason_detail: (dispute.reason_detail as string | null) ?? null,
    admin_note: (body.admin_note ?? dispute.admin_note) as string | null,
    rejection_reason:
      body.action === "reject" ? (body.rejection_reason ?? null) : null,
    refund_amount:
      body.action === "record_refund"
        ? toNumber(body.refund_amount)
        : (dispute.refund_amount as number | null),
    refund_method:
      (body.action === "record_refund"
        ? body.refund_method
        : dispute.refund_method) as string | null,
    refund_bank_name:
      (body.action === "record_refund"
        ? body.refund_bank_name
        : dispute.refund_bank_name) as string | null,
    refund_account_number:
      (body.action === "record_refund"
        ? body.refund_account_number
        : dispute.refund_account_number) as string | null,
    refund_account_holder:
      (body.action === "record_refund"
        ? body.refund_account_holder
        : dispute.refund_account_holder) as string | null,
    currency_code: String(dispute.currency_code ?? "idr"),
  })

  return res.json({ dispute: fresh })
}
