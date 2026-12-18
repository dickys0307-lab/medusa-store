import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { getCustomerId } from "../../../../modules/membership/customer"
import { readPromotionTarget } from "../../../../modules/membership/helpers"
import { retrievePromotionByCode } from "../../../../modules/membership/promotions"

/**
 * POST /store/membership/validate-voucher
 *
 * Guards the storefront's promo-code input against the voucher access target:
 *  - `general` / `both` codes are open to everyone (also handled by Medusa).
 *  - `member` codes are only accepted for signed-in customers with an active
 *    VIP membership.
 *
 * Unknown codes are left to Medusa's own validation so this endpoint never
 * blocks a legitimate, non-membership promotion.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as { codes?: unknown }

  const codes = Array.isArray(body.codes)
    ? body.codes.map((code) => String(code).trim()).filter(Boolean)
    : []

  if (codes.length === 0) {
    res.json({ allowed: true, reason: null })
    return
  }

  const customerId = getCustomerId(req)
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  // Lazily resolved so anonymous/general-only carts never touch the DB.
  let isMember: boolean | null = null

  for (const code of codes) {
    const promotion = await retrievePromotionByCode(req.scope, code)

    if (!promotion) {
      continue
    }

    if (readPromotionTarget(promotion.metadata) !== "member") {
      continue
    }

    if (isMember === null) {
      const memberships = customerId
        ? await service.listCustomerMemberships(
            { customer_id: customerId, status: "active" },
            { take: 1 }
          )
        : []
      isMember = memberships.length > 0
    }

    if (!isMember) {
      res.json({
        allowed: false,
        reason:
          "Voucher ini khusus member VIP. Aktifkan membership Norda Anda untuk memakainya.",
      })
      return
    }
  }

  res.json({ allowed: true, reason: null })
}
