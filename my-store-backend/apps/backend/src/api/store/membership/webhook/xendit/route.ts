import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../../modules/membership"
import MembershipModuleService from "../../../../../modules/membership/service"
import { activateMembership } from "../../../../../modules/membership/activation"
import { readEnv } from "../../../../../modules/xendit/env"
import { isXenditPaid } from "../../../../../modules/membership/payments"

type XenditWebhook = {
  external_id?: string
  status?: string
  id?: string
}

/**
 * POST /store/membership/webhook/xendit
 * Xendit invoice callback. The `x-callback-token` header is validated against
 * `XENDIT_WEBHOOK_TOKEN` before the membership is activated.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const expectedToken = readEnv("XENDIT_WEBHOOK_TOKEN")
  const callbackToken = req.headers["x-callback-token"]

  if (expectedToken && callbackToken !== expectedToken) {
    return res.status(401).json({ received: false, message: "Callback token tidak valid." })
  }

  const body = (req.body ?? {}) as XenditWebhook
  const reference = body.external_id

  if (!reference) {
    return res.status(400).json({ received: false, message: "external_id wajib diisi." })
  }

  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const [membership] = await service.listCustomerMemberships(
    { payment_reference: reference },
    { take: 1 }
  )

  if (!membership) {
    return res.json({ received: true, matched: false })
  }

  const paid = isXenditPaid(body.status ?? null)

  if (paid) {
    await activateMembership(req.scope, membership.id, logger)
  }

  res.json({ received: true, matched: true, activated: paid })
}
