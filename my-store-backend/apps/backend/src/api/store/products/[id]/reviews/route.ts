import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { REVIEW_MODULE } from "../../../../../modules/review"
import ReviewModuleService from "../../../../../modules/review/service"
import {
  EMPTY_REVIEW_SUMMARY,
  computeReviewSummary,
  isReviewSort,
  sortReviews,
  type ReviewSort,
} from "../../../../../modules/review/helpers"

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50
// A product page never paginates past this hard cap when aggregating the
// summary; the summary must reflect every visible review of the product.
const SUMMARY_SCAN_LIMIT = 2000

/**
 * GET /store/products/:id/reviews
 * Public listing of a product's *visible* (published) reviews plus the average
 * rating / star distribution summary. Only published reviews count.
 *
 * Query params:
 *   ?sort=newest|highest|lowest   ?page=1   ?limit=10
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id

  if (!productId) {
    return res.status(400).json({
      code: "invalid_argument",
      message: "ID produk wajib diisi.",
    })
  }

  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)

  const sortParam =
    typeof req.query?.sort === "string" ? req.query.sort.trim() : ""
  const sort: ReviewSort = isReviewSort(sortParam) ? sortParam : "newest"

  const pageNumber = Number(req.query?.page)
  const page =
    Number.isFinite(pageNumber) && pageNumber > 0 ? Math.floor(pageNumber) : 1

  const limitNumber = Number(req.query?.limit)
  const limit =
    Number.isFinite(limitNumber) && limitNumber > 0
      ? Math.min(Math.floor(limitNumber), MAX_LIMIT)
      : DEFAULT_LIMIT

  const published = await service.listProductReviews(
    { product_id: productId, status: "published" },
    { take: SUMMARY_SCAN_LIMIT, order: { created_at: "DESC" } }
  )

  const summary = published.length
    ? computeReviewSummary(published)
    : { ...EMPTY_REVIEW_SUMMARY, distribution: { ...EMPTY_REVIEW_SUMMARY.distribution } }

  const sorted = sortReviews(published, sort)
  const total = sorted.length
  const start = (page - 1) * limit
  const reviews = sorted.slice(start, start + limit)

  return res.json({
    product_id: productId,
    summary,
    reviews,
    count: total,
    page,
    limit,
    has_more: start + reviews.length < total,
    sort,
  })
}
