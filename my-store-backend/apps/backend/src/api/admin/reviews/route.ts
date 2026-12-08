import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { REVIEW_MODULE } from "../../../modules/review"
import ReviewModuleService from "../../../modules/review/service"
import { REVIEW_STATUSES } from "../../../modules/review/helpers"

/**
 * GET /admin/reviews
 * Lists product reviews for moderation, newest first.
 *
 * Query params:
 *   ?status=published|pending_review|hidden
 *   ?product_id=prod_...            ?customer_id=cus_...
 *   ?order_id=order_...             ?rating=1..5   ?limit=100
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)

  const filters: Record<string, unknown> = {}

  const status =
    typeof req.query?.status === "string" ? req.query.status.trim() : ""
  if (status && (REVIEW_STATUSES as readonly string[]).includes(status)) {
    filters.status = status
  }

  const productId =
    typeof req.query?.product_id === "string" ? req.query.product_id.trim() : ""
  if (productId) {
    filters.product_id = productId
  }

  const customerId =
    typeof req.query?.customer_id === "string"
      ? req.query.customer_id.trim()
      : ""
  if (customerId) {
    filters.customer_id = customerId
  }

  const orderId =
    typeof req.query?.order_id === "string" ? req.query.order_id.trim() : ""
  if (orderId) {
    filters.order_id = orderId
  }

  const rating = Number(req.query?.rating)
  if (Number.isFinite(rating) && rating >= 1 && rating <= 5) {
    filters.rating = Math.round(rating)
  }

  const requestedLimit = Number(req.query?.limit)
  const take = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 200)
    : 100

  const reviews = await service.listProductReviews(filters, {
    order: { created_at: "DESC" },
    take,
  })

  return res.json({ reviews, count: reviews.length })
}
