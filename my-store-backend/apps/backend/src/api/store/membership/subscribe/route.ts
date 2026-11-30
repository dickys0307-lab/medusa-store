import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { ensureDefaultPlan } from "../../../../modules/membership/activation"
import { getCustomerId, resolveCustomer } from "../../../../modules/membership/customer"
import { normalizeProvider } from "../../../../modules/membership/helpers"
import {
  createMidtransMembershipCharge,
  createXenditMembershipCharge,
} from "../../../../modules/membership/payments"

type SubscribeBody = {
  plan_id?: string
  provider?: string
}

/**
 * Builds a short, unique, alphanumeric payment reference that is safe to hand
 * to Midtrans (order_id) and Xendit (external_id).
 */
const buildReference = (): string =>
  `VIP${Date.now().toString(36).toUpperCase()}${Math.random()
    .toString(36)
    .slice(2, 7)
    .toUpperCase()}`

/**
 * POST /store/membership/subscribe
 * Starts a VIP membership purchase for the signed-in customer. Creates a
 * pending membership, then — depending on the chosen provider — opens a real
 * Midtrans Snap session or a Xendit invoice. `manual` simply returns
 * instructions for a bank transfer plus the reference to confirm.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = getCustomerId(req)

  if (!customerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Silakan masuk terlebih dahulu untuk bergabung menjadi member VIP."
    )
  }

  const body = (req.body ?? {}) as SubscribeBody
  const provider = normalizeProvider(body.provider)

  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  await ensureDefaultPlan(req.scope)

  const plans = await service.listMembershipPlans(
    { is_active: true },
    { order: { sort_order: "ASC" }, take: 50 }
  )

  const plan = body.plan_id
    ? plans.find((item) => item.id === body.plan_id)
    : plans[0]

  if (!plan) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Paket membership tidak ditemukan atau sudah tidak aktif."
    )
  }

  const customer = await resolveCustomer(req)
  const reference = buildReference()

  const [membership] = await service.createCustomerMemberships([
    {
      customer_id: customerId,
      plan_id: plan.id,
      plan_name: plan.name,
      status: "pending",
      amount: plan.price,
      currency_code: "idr",
      payment_provider: provider,
      payment_reference: reference,
      metadata: { provider, plan_id: plan.id, customer_email: customer?.email ?? null },
    },
  ])

  const payment = {
    provider,
    reference,
    token: null as string | null,
    redirect_url: null as string | null,
    invoice_id: null as string | null,
    invoice_url: null as string | null,
    manual: provider === "manual",
  }

  if (provider === "midtrans") {
    const charge = await createMidtransMembershipCharge({
      reference,
      amount: plan.price,
      planName: plan.name,
      customer: customer ?? undefined,
    })

    payment.token = charge.token
    payment.redirect_url = charge.redirectUrl
  } else if (provider === "xendit") {
    const charge = await createXenditMembershipCharge({
      reference,
      amount: plan.price,
      planName: plan.name,
      customer: customer ?? undefined,
    })

    payment.invoice_id = charge.invoiceId
    payment.invoice_url = charge.invoiceUrl
  }

  const [updated] = await service.updateCustomerMemberships([
    {
      id: membership.id,
      metadata: {
        provider,
        plan_id: plan.id,
        customer_email: customer?.email ?? null,
        midtrans_token: payment.token,
        midtrans_redirect_url: payment.redirect_url,
        xendit_invoice_id: payment.invoice_id,
        xendit_invoice_url: payment.invoice_url,
      },
    },
  ])

  res.status(201).json({ membership: updated, plan, payment })
}
