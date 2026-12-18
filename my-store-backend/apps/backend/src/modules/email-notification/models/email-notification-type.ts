import { model } from "@medusajs/framework/utils"

/**
 * An admin-managed email type (notification template).
 *
 * The built-in notifications (order placed, payment captured, …) render from a
 * fixed set of React-free HTML templates in `./templates`. This model lets an
 * admin create additional types with a free-text subject/body from the
 * "Email Notifications" page.
 *
 * trigger: which lifecycle event should use this template instead of the
 *          built-in one. "manual" means the type is only sent from the Admin
 *          page (see `/admin/email-notification-types/:id/send`).
 * body:    free text; supports `{{placeholders}}` (e.g. {{customer_name}},
 *          {{order_number}}, {{total}}, {{items}}, {{tracking_number}}).
 */
const EmailNotificationType = model.define("email_notification_type", {
  id: model.id().primaryKey(),
  key: model.text(),
  name: model.text(),
  subject: model.text(),
  body: model.text(),
  trigger: model.text().default("manual"),
  description: model.text().nullable(),
  is_active: model.boolean().default(true),
})

export default EmailNotificationType
