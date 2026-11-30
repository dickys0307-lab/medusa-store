import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { activateMembership } from "../../../../modules/membership/activation"
import { getCustomerId } from "../../../../modules/membership/customer"
import { listWallet } from "../../../../modules/membership/wallet"
import {
  fetchMidtransTransactionStatus,
  fetchXenditInvoiceStatus,
  isMidtransPaid,
  isXenditPaid,
} from "../../../../modules/membership/payments"

type ConfirmBody = {
  membership_id?: string
  reference?: string
}

type MembershipMetadata = {
  xendit_invoice_id?: string | null
}

const readMetadata = (value: unknown): MembershipMetadata =>
  (value && typeof value === "object" ? value : {}) as MembershipMetadata

/**
 * POST /store/membership/confirm
 * Verifies the payment for a pending membership and, when settled, activates
 * the membership and issues the bundled vouchers.
 *
 *  - midtrans -> polls the Snap transaction status by reference.
 *  - xendit   -> polls the invoice status.
 *  - manual   -> treated as confirmed (bank transfer already made), so local
 *                testing can reach a fully active membership without waiting
 *                for a provider callback on localhost.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = getCustomerId(req)

  if (!customerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Silakan masuk terlebih dahulu untuk mengonfirmasi membership Anda."
    )
  }

  const body = (req.body ?? {}) as ConfirmBody
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const memberships = await service.listCustomerMemberships(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 20 }
  )

  const membership = body.membership_id
    ? memberships.find((item) => item.id === body.membership_id)
    : body.reference
      ? memberships.find((item) => item.payment_reference === body.reference)
      : memberships.find((item) => item.status === "pending")

  if (!membership) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Data membership tidak ditemukan."
    )
  }

  if (membership.status === "active") {
    const { vouchers, counts } = await listWallet(req.scope, customerId)
    return res.json({ membership, activated: true, vouchers, counts })
  }

  const provider = membership.payment_provider ?? "manual"
  let paid = false

  if (provider === "midtrans" && membership.payment_reference) {
    const status = await fetchMidtransTransactionStatus(membership.payment_reference)
    paid = status ? isMidtransPaid(status.transactionStatus) : false
  } else if (provider === "xendit") {
    const invoiceId = readMetadata(membership.metadata).xendit_invoice_id
    const status = invoiceId ? await fetchXenditInvoiceStatus(invoiceId) : null
    paid = isXenditPaid(status)
  } else {
    // Manual payment: the customer confirms the bank transfer here, and an
    // admin can also confirm it from the dashboard.
    paid = true
  }

  if (!paid) {
    return res.json({
      membership,
      activated: false,
      message:
        "Pembayaran belum kami terima. Selesaikan pembayaran lalu coba konfirmasi kembali.",
    })
  }

  const activated = await activateMembership(req.scope, membership.id, logger)
  const { vouchers, counts } = await listWallet(req.scope, customerId)

  res.json({ membership: activated ?? membership, activated: true, vouchers, counts })
}
