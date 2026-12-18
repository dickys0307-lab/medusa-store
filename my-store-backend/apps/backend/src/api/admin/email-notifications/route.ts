import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { EMAIL_NOTIFICATION_MODULE } from "../../../modules/email-notification"
import EmailNotificationModuleService from "../../../modules/email-notification/service"

/**
 * GET /admin/email-notifications
 * Lists the most recent notification email log entries, newest first.
 *
 * Optional query params:
 *   ?type=order_placed|payment_captured|order_shipped|order_canceled|order_completed|refund_processed|dispute_submitted|sample
 *   ?limit=100
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service =
    req.scope.resolve<EmailNotificationModuleService>(EMAIL_NOTIFICATION_MODULE)

  const type =
    typeof req.query?.type === "string" && req.query.type.trim()
      ? req.query.type.trim()
      : undefined

  const requestedLimit = Number(req.query?.limit)
  const take = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 200)
    : 100

  const filters: Record<string, unknown> = {}
  if (type) {
    filters.type = type
  }

  const notifications = await service.listEmailNotificationLogs(filters, {
    order: { created_at: "DESC" },
    take,
  })

  res.json({ notifications, count: notifications.length })
}
