import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { ensureDefaultPlan } from "../../../../modules/membership/activation"
import { listWallet } from "../../../../modules/membership/wallet"
import { getCustomerId } from "../../../../modules/membership/customer"

/**
 * GET /store/membership/me
 * Returns the signed-in customer's membership status (active plan + validity)
 * together with the full voucher wallet grouped by status.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = getCustomerId(req)

  if (!customerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Silakan masuk terlebih dahulu untuk melihat status membership Anda."
    )
  }

  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  // Safety net so a fresh install always has a plan to join.
  await ensureDefaultPlan(req.scope)

  const memberships = await service.listCustomerMemberships(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 20 }
  )

  const membership =
    memberships.find((item) => item.status === "active") ?? null

  const settings = await service.listMembershipPlans(
    { is_active: true },
    { order: { sort_order: "ASC" }, take: 50 }
  )

  const { vouchers, counts } = await listWallet(req.scope, customerId)

  res.json({
    membership,
    memberships,
    plan: settings[0] ?? null,
    vouchers,
    counts,
  })
}
