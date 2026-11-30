import { model } from "@medusajs/framework/utils"

/**
 * The membership state of a single customer.
 *
 * status: "pending" (awaiting payment) | "active" | "expired"
 * payment_provider: "midtrans" | "xendit" | "manual"
 *
 * `plan_name` / `amount` are snapshotted at purchase time so an admin editing
 * the plan later never changes what an existing member already paid for.
 */
const CustomerMembership = model.define("customer_membership", {
  id: model.id().primaryKey(),
  customer_id: model.text(),
  plan_id: model.text().nullable(),
  plan_name: model.text().nullable(),
  status: model.text().default("pending"),
  amount: model.number().nullable(),
  currency_code: model.text().default("idr"),
  payment_provider: model.text().nullable(),
  payment_reference: model.text().nullable(),
  started_at: model.dateTime().nullable(),
  expires_at: model.dateTime().nullable(),
  metadata: model.json().nullable(),
})

export default CustomerMembership
