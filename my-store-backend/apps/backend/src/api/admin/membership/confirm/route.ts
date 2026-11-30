import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { activateMembership } from "../../../../modules/membership/activation"

type ConfirmBody = {
  membership_id?: string
}

/**
 * POST /admin/membership/confirm
 * Manually activates a pending membership (e.g. a bank transfer that was
 * verified out-of-band). Issues the bundled vouchers through the normal
 * activation flow.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as ConfirmBody
  const membershipId = body.membership_id?.trim()

  if (!membershipId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "membership_id wajib diisi."
    )
  }

  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const [membership] = await service.listCustomerMemberships(
    { id: membershipId },
    { take: 1 }
  )

  if (!membership) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Membership tidak ditemukan.")
  }

  const activated = await activateMembership(req.scope, membership.id, logger)

  res.json({ membership: activated ?? membership, activated: true })
}
