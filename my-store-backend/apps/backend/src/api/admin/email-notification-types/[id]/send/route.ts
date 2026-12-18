import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { sendCustomNotification } from "../../../../../modules/email-notification/notifier"

type SendBody = {
  /** Order whose data fills the template placeholders (optional). */
  order_id?: string
  /** Override the destination address (defaults to the order's customer). */
  to?: string
}

/**
 * POST /admin/email-notification-types/:id/send
 *
 * Sends an admin-created email type on demand. Provide an `order_id` to fill the
 * placeholders ({{customer_name}}, {{order_number}}, …) or just `to` to send a
 * generic version of the template.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const body = (req.body ?? {}) as SendBody

  const result = await sendCustomNotification(req.scope, id, {
    order_id: body.order_id?.trim() || undefined,
    to: body.to?.trim() || undefined,
  })

  res.json({ id, ...result })
}
