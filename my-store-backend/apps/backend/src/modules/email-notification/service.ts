import { MedusaService } from "@medusajs/framework/utils"

import { EmailNotificationLog, EmailNotificationType } from "./models"

/**
 * Persistence layer for the automatic email notifications. The orchestration
 * (template rendering + SMTP send) lives in `./notifier` so it can resolve the
 * order/cart/query services from the Medusa container.
 */
class EmailNotificationModuleService extends MedusaService({
  EmailNotificationLog,
  EmailNotificationType,
}) {}

export default EmailNotificationModuleService
