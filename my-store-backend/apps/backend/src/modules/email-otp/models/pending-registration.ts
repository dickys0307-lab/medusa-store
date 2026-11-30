import { model } from "@medusajs/framework/utils"

const PendingRegistration = model.define("email_otp_pending_registration", {
  id: model.id().primaryKey(),
  email: model.text().unique(),
  first_name: model.text().nullable(),
  last_name: model.text().nullable(),
  phone: model.text().nullable(),
  otp_hash: model.text(),
  expires_at: model.dateTime(),
  is_verified: model.boolean().default(false),
  attempts: model.number().default(0),
})

export default PendingRegistration
