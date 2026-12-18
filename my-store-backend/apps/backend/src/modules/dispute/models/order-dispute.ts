import { model } from "@medusajs/framework/utils"

/**
 * A customer-initiated complaint / return / refund / COD-dispute request for a
 * single order.
 *
 * type: "return" | "refund" | "complaint" | "cod_dispute"
 * status: "submitted" -> "under_review" -> "approved" | "rejected"
 *         -> "item_returning" -> "received" -> "refund_recorded" -> "resolved"
 * resolution: "return_item" (barang dikembalikan) | "refund" (dana dikembalikan) | null
 * refund_status: "recorded" | "not_applicable" | null
 *
 * `is_cod`, `order_total` and `refundable_amount` are snapshotted at creation
 * time so a later order edit never changes what was actually requested.
 */
const OrderDispute = model.define("order_dispute", {
  id: model.id().primaryKey(),
  order_id: model.text(),
  customer_id: model.text().nullable(),
  order_display_id: model.number().nullable(),
  currency_code: model.text().default("idr"),
  type: model.text(),
  status: model.text().default("submitted"),
  resolution: model.text().nullable(),
  reason_code: model.text().nullable(),
  reason_detail: model.text().nullable(),
  items: model.json().nullable(),
  evidence: model.json().nullable(),
  is_cod: model.boolean().default(false),
  order_total: model.number().nullable(),
  refundable_amount: model.number().nullable(),
  refund_amount: model.number().nullable(),
  refund_method: model.text().nullable(),
  // Bank account the manual refund was transferred to. Auto-filled from the
  // customer's saved refund account (customer.metadata.refund_*) but stored on
  // the dispute as an immutable snapshot of where the money was sent.
  refund_bank_name: model.text().nullable(),
  refund_account_number: model.text().nullable(),
  refund_account_holder: model.text().nullable(),
  refund_reference: model.text().nullable(),
  refund_note: model.text().nullable(),
  refund_status: model.text().nullable(),
  admin_note: model.text().nullable(),
  rejection_reason: model.text().nullable(),
  reviewed_by: model.text().nullable(),
  reviewed_at: model.dateTime().nullable(),
  resolved_at: model.dateTime().nullable(),
  metadata: model.json().nullable(),
})

export default OrderDispute
