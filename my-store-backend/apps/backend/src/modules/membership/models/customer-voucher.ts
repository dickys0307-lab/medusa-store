import { model } from "@medusajs/framework/utils"

/**
 * A voucher in a customer's wallet.
 *
 * Every voucher is backed by a native Medusa promotion (`promotion_id`) so the
 * `promo_code` can be applied to a real cart and the discount is honoured all
 * the way through checkout and the payment provider.
 *
 * status: "available" | "used" | "expired"
 * discount_type: "percentage" | "fixed" | "free_shipping"
 */
const CustomerVoucher = model.define("customer_voucher", {
  id: model.id().primaryKey(),
  customer_id: model.text(),
  membership_id: model.text().nullable(),
  promo_code: model.text(),
  title: model.text(),
  description: model.text().nullable(),
  discount_type: model.text().default("percentage"),
  discount_value: model.number().default(0),
  min_purchase: model.number().nullable(),
  status: model.text().default("available"),
  promotion_id: model.text().nullable(),
  expires_at: model.dateTime().nullable(),
  used_at: model.dateTime().nullable(),
})

export default CustomerVoucher
