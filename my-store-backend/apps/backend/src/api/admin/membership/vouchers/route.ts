import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"

/**
 * GET /admin/membership/vouchers
 * Lists every voucher issued to customers, newest first.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const vouchers = await service.listCustomerVouchers(
    {},
    { order: { created_at: "DESC" }, take: 200 }
  )

  res.json({ vouchers, count: vouchers.length })
}
