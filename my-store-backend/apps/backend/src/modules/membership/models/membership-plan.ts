import { model } from "@medusajs/framework/utils"

/**
 * A purchasable VIP membership package (e.g. "Norda VIP Pass").
 *
 * `benefits` and `voucher_templates` are stored as JSON so the admin can edit
 * the marketing copy and the bundle of vouchers that is issued on activation
 * without a schema migration.
 *
 * `voucher_templates` shape:
 *   [{ title, description, discount_type, discount_value, min_purchase, valid_days }]
 */
const MembershipPlan = model.define("membership_plan", {
  id: model.id().primaryKey(),
  name: model.text(),
  description: model.text().nullable(),
  price: model.number().default(0),
  duration_days: model.number().default(30),
  benefits: model.json().nullable(),
  voucher_templates: model.json().nullable(),
  is_active: model.boolean().default(true),
  sort_order: model.number().default(0),
})

export default MembershipPlan
