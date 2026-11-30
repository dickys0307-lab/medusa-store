import { model } from "@medusajs/framework/utils"

/**
 * A record of every automatic notification email the backend tried to send.
 *
 * It doubles as the audit trail shown on the Admin "Email Notifications" page
 * (http://localhost:9000/app/notifications) and drives the manual test button.
 *
 * type: "order_placed" | "payment_captured" | "abandoned_cart" | "sample"
 * status: "sent" | "failed"
 * reference_type: "order" | "cart" | null
 */
const EmailNotificationLog = model.define("email_notification_log", {
  id: model.id().primaryKey(),
  to: model.text(),
  type: model.text(),
  reference_id: model.text().nullable(),
  reference_type: model.text().nullable(),
  subject: model.text().nullable(),
  status: model.text().default("sent"),
  error: model.text().nullable(),
  message_id: model.text().nullable(),
  payload: model.json().nullable(),
  sent_at: model.dateTime().nullable(),
})

export default EmailNotificationLog
