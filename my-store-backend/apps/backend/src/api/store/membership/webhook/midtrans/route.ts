import { createHash } from "crypto"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../../modules/membership"
import MembershipModuleService from "../../../../../modules/membership/service"
import { activateMembership } from "../../../../../modules/membership/activation"
import { readEnv } from "../../../../../modules/midtrans/env"
import { isMidtransPaid } from "../../../../../modules/membership/payments"

type MidtransNotification = {
  order_id?: string
  status_code?: string
  gross_amount?: string
  transaction_status?: string
  fraud_status?: string
  signature_key?: string
}

const sha512 = (value: string): string =>
  createHash("sha512").update(value).digest("hex")

/**
 * POST /store/membership/webhook/midtrans
 * Midtrans payment notification. Activates the membership (and issues its
 * vouchers) as soon as Midtrans reports a settled transaction. Safe to call
 * repeatedly — activation is idempotent.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as MidtransNotification
  const reference = body.order_id

  if (!reference) {
    return res.status(400).json({ received: false, message: "order_id wajib diisi." })
  }

  const serverKey = readEnv("MIDTRANS_SERVER_KEY")

  // Verify the notification signature when Midtrans supplies one.
  if (body.signature_key && serverKey) {
    const expected = sha512(
      `${reference}${body.status_code ?? ""}${body.gross_amount ?? ""}${serverKey}`
    )

    if (expected !== body.signature_key) {
      return res.status(401).json({ received: false, message: "Signature tidak valid." })
    }
  }

  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const [membership] = await service.listCustomerMemberships(
    { payment_reference: reference },
    { take: 1 }
  )

  if (!membership) {
    // Acknowledge so Midtrans doesn't keep retrying a reference we don't own.
    return res.json({ received: true, matched: false })
  }

  const paid = isMidtransPaid(String(body.transaction_status ?? ""))

  if (paid) {
    await activateMembership(req.scope, membership.id, logger)
  }

  res.json({ received: true, matched: true, activated: paid })
}
