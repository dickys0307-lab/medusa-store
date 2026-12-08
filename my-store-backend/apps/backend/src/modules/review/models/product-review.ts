import { model } from "@medusajs/framework/utils"

/**
 * A customer product review left on a completed order.
 *
 * One row per (customer_id, order_id, product_id) — the store route upserts so
 * a customer can edit their own review but never spam duplicates for the same
 * purchased item. `is_verified_purchase` is always true because a row can only
 * be created from the buyer's own completed order.
 */
const ProductReview = model.define("product_review", {
  id: model.id().primaryKey(),
  product_id: model.text(),
  variant_id: model.text().nullable(),
  customer_id: model.text(),
  order_id: model.text(),
  order_display_id: model.number().nullable(),
  rating: model.number(),
  title: model.text().nullable(),
  comment: model.text(),
  // published | pending_review | hidden
  status: model.text().default("published"),
  is_verified_purchase: model.boolean().default(true),
  // Snapshot of the reviewer + purchased variant so the product page never has
  // to expand the customer relation just to render a review.
  reviewer_name: model.text().nullable(),
  variant_title: model.text().nullable(),
  admin_reply: model.text().nullable(),
  admin_replied_at: model.dateTime().nullable(),
  metadata: model.json().nullable(),
})

export default ProductReview
