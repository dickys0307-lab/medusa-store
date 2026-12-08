import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { REVIEW_MODULE } from "../../../../modules/review"
import ReviewModuleService from "../../../../modules/review/service"
import {
  REVIEW_STATUSES,
  type ReviewStatus,
} from "../../../../modules/review/helpers"

const updateSchema = z.object({
  status: z.enum(REVIEW_STATUSES).optional(),
  admin_reply: z.string().trim().max(2000).nullable().optional(),
})

/**
 * GET /admin/reviews/:id
 * Full detail of a single product review (with customer / product / order ids).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)

  let review
  try {
    review = await service.retrieveProductReview(id)
  } catch {
    review = null
  }

  if (!review) {
    return res.status(404).json({
      code: "review_not_found",
      message: "Ulasan tidak ditemukan.",
    })
  }

  return res.json({ review })
}

/**
 * PATCH /admin/reviews/:id
 * Moderation: change the visibility status and/or attach a single admin reply.
 * Clearing `admin_reply` (null / empty) removes the reply and its timestamp.
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)

  const parsed = updateSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: parsed.error.issues.map((issue) => issue.message).join("; "),
    })
  }

  let review
  try {
    review = await service.retrieveProductReview(id)
  } catch {
    review = null
  }

  if (!review) {
    return res.status(404).json({
      code: "review_not_found",
      message: "Ulasan tidak ditemukan.",
    })
  }

  const update: Record<string, unknown> = {}

  if (parsed.data.status) {
    update.status = parsed.data.status as ReviewStatus
  }

  if (parsed.data.admin_reply !== undefined) {
    const reply = (parsed.data.admin_reply ?? "").trim()
    update.admin_reply = reply || null
    update.admin_replied_at = reply ? new Date() : null
  }

  if (Object.keys(update).length === 0) {
    return res.status(400).json({
      code: "no_changes",
      message: "Tidak ada perubahan yang dikirim.",
    })
  }

  await service.updateProductReviews([{ id, ...update }])
  const fresh = await service.retrieveProductReview(id)

  return res.json({ review: fresh })
}

/**
 * DELETE /admin/reviews/:id
 * Soft-deletes a review (e.g. spam / abusive content).
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)

  let review
  try {
    review = await service.retrieveProductReview(id)
  } catch {
    review = null
  }

  if (!review) {
    return res.status(404).json({
      code: "review_not_found",
      message: "Ulasan tidak ditemukan.",
    })
  }

  await service.softDeleteProductReviews([id])

  return res.json({ id, object: "product_review", deleted: true })
}
