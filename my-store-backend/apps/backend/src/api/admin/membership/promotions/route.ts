import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listMemberVoucherPromotions } from "../../../../modules/membership/promotions"

/**
 * GET /admin/membership/promotions
 *
 * Lists Promotions entries whose access target is `member` or `both`, in the
 * shape the Membership dashboard's voucher picker expects. This is the bridge
 * that lets admins bundle real promotions into a VIP plan without hand-writing
 * JSON.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const promotions = await listMemberVoucherPromotions(req.scope)

  res.json({ promotions, count: promotions.length })
}
