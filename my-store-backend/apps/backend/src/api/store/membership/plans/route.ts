import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { ensureDefaultPlan } from "../../../../modules/membership/activation"

/**
 * GET /store/membership/plans
 * Public: lists the active VIP plans (with benefits + bundled vouchers).
 */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const service = _req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  let plans = await service.listMembershipPlans(
    { is_active: true },
    { order: { sort_order: "ASC", created_at: "ASC" }, take: 50 }
  )

  // Safety net: never show an empty membership page on a fresh install.
  if (plans.length === 0) {
    await ensureDefaultPlan(_req.scope)
    plans = await service.listMembershipPlans(
      { is_active: true },
      { order: { sort_order: "ASC", created_at: "ASC" }, take: 50 }
    )
  }

  res.json({ plans, count: plans.length })
}
