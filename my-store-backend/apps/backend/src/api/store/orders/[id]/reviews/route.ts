import type {
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { REVIEW_MODULE } from "../../../../../modules/review"
import ReviewModuleService from "../../../../../modules/review/service"
import {
  DEFAULT_REVIEW_STATUS,
  MAX_COMMENT_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_COMMENT_LENGTH,
  buildReviewerName,
  clampRating,
  findOrderItemByProduct,
  isOrderCompleted,
  sanitizeComment,
  sanitizeTitle,
} from "../../../../../modules/review/helpers"
import { loadReviewOrder } from "../../../../../modules/review/query"

const createSchema = z.object({
  product_id: z.string().trim().min(1, "Produk tidak valid."),
  variant_id: z.string().trim().min(1).optional().nullable(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(MAX_TITLE_LENGTH).optional().nullable(),
  comment: z.string().trim().min(MIN_COMMENT_LENGTH).max(MAX_COMMENT_LENGTH),
})

const toDisplayId = (
  value: string | number | null | undefined
): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }
  if (value != null) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** Builds the lightweight per-item eligibility snapshot for the storefront. */
const buildEligibilityItems = (
  order: NonNullable<Awaited<ReturnType<typeof loadReviewOrder>>>,
  existingByProduct: Map<string, unknown>
) =>
  (order.items ?? []).map((item) => {
    const productId = item.product_id ?? ""
    return {
      product_id: productId,
      variant_id: item.variant_id ?? null,
      title: item.product_title ?? item.title ?? "Produk",
      variant_title: item.variant_title ?? null,
      thumbnail: item.thumbnail ?? null,
      quantity: Number(item.quantity ?? 0),
      review: productId ? existingByProduct.get(productId) ?? null : null,
    }
  })

/**
 * GET /store/orders/:id/reviews
 * Tells the signed-in customer which products of their order are reviewable
 * (order must be "Selesai") and which of those have already been reviewed.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const customerId = (req as MedusaStoreRequest).auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({
      code: "unauthorized",
      message: "Silakan masuk untuk mengulas produk pada pesanan ini.",
    })
  }

  const order = await loadReviewOrder(req.scope, id)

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

  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)
  const existing = await service.listProductReviews(
    { order_id: id, customer_id: customerId },
    { take: 200 }
  )

  const existingByProduct = new Map<string, unknown>()
  for (const review of existing) {
    existingByProduct.set(String(review.product_id), review)
  }

  return res.json({
    order_id: id,
    is_completed: isOrderCompleted(order),
    order_status: order.status ?? null,
    fulfillment_status: order.fulfillment_status ?? null,
    items: buildEligibilityItems(order, existingByProduct),
  })
}

/**
 * POST /store/orders/:id/reviews
 * Creates (or updates) the customer's review for a product purchased in this
 * order. Rejected unless the order belongs to the customer and is "Selesai".
 *
 * One review per (customer, order, product): a repeat submission edits the
 * existing row instead of creating a duplicate.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const customerId = (req as MedusaStoreRequest).auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({
      code: "unauthorized",
      message: "Silakan masuk untuk mengirim ulasan.",
    })
  }

  const parsed = createSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: parsed.error.issues.map((issue) => issue.message).join("; "),
    })
  }

  const body = parsed.data

  const rating = clampRating(body.rating)
  if (rating == null) {
    return res.status(400).json({
      code: "invalid_rating",
      message: "Rating harus berupa angka 1 sampai 5.",
    })
  }

  const comment = sanitizeComment(body.comment)
  if (comment.length < MIN_COMMENT_LENGTH) {
    return res.status(400).json({
      code: "comment_too_short",
      message: `Ulasan minimal ${MIN_COMMENT_LENGTH} karakter.`,
    })
  }
  if (comment.length > MAX_COMMENT_LENGTH) {
    return res.status(400).json({
      code: "comment_too_long",
      message: `Ulasan maksimal ${MAX_COMMENT_LENGTH} karakter.`,
    })
  }

  const order = await loadReviewOrder(req.scope, id)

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

  if (!isOrderCompleted(order)) {
    return res.status(400).json({
      code: "order_not_completed",
      message:
        "Ulasan hanya bisa dikirim setelah pesanan berstatus Selesai.",
    })
  }

  const orderItem = findOrderItemByProduct(order, body.product_id)
  if (!orderItem) {
    return res.status(400).json({
      code: "product_not_in_order",
      message: "Produk ini bukan bagian dari pesanan Anda.",
    })
  }

  const service = req.scope.resolve<ReviewModuleService>(REVIEW_MODULE)

  const existing = await service.listProductReviews(
    { customer_id: customerId, order_id: id, product_id: body.product_id },
    { take: 1 }
  )

  const shared = {
    product_id: body.product_id,
    variant_id: orderItem.variant_id ?? body.variant_id ?? null,
    customer_id: customerId,
    order_id: id,
    order_display_id: toDisplayId(order.display_id),
    rating,
    title: sanitizeTitle(body.title),
    comment,
    is_verified_purchase: true,
    reviewer_name: buildReviewerName(order.customer),
    variant_title: orderItem.variant_title ?? null,
  }

  let saved
  if (existing[0]) {
    // Edit path: keep the current moderation status so an admin-hidden review
    // is not silently re-published by an edit.
    ;[saved] = await service.updateProductReviews([
      { id: existing[0].id, ...shared },
    ])
  } else {
    ;[saved] = await service.createProductReviews([
      { ...shared, status: DEFAULT_REVIEW_STATUS },
    ])
  }

  return res.status(existing[0] ? 200 : 201).json({ review: saved })
}
