import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../../modules/membership"
import MembershipModuleService from "../../../../../modules/membership/service"
import { buildPlanRecord, resolveVoucherTemplates } from "../route"

type PlanBody = {
  name?: string
  description?: string | null
  price?: number | string
  duration_days?: number | string
  benefits?: unknown
  voucher_templates?: unknown
  /** Promotion ids picked from the Promotions dashboard (new picker flow). */
  voucher_promotion_ids?: unknown
  is_active?: boolean
  sort_order?: number | string
}

/**
 * PATCH /admin/membership/plans/:id
 * Updates a VIP plan in place.
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const { id } = req.params

  const [existing] = await service.listMembershipPlans({ id }, { take: 1 })

  if (!existing) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Paket membership tidak ditemukan.")
  }

  const body = (req.body ?? {}) as PlanBody

  const voucherTemplates = await resolveVoucherTemplates(req.scope, {
    voucher_promotion_ids: body.voucher_promotion_ids,
    voucher_templates: body.voucher_templates ?? existing.voucher_templates,
  })

  const record = buildPlanRecord({
    name: body.name ?? existing.name,
    description: body.description ?? existing.description,
    price: body.price ?? existing.price,
    duration_days: body.duration_days ?? existing.duration_days,
    benefits: body.benefits ?? existing.benefits,
    voucher_templates: voucherTemplates,
    is_active: body.is_active ?? existing.is_active,
    sort_order: body.sort_order ?? existing.sort_order,
  })

  const [plan] = await service.updateMembershipPlans([{ id, ...record }])

  res.json({ plan })
}

/**
 * DELETE /admin/membership/plans/:id
 * Removes a VIP plan. Existing memberships keep their snapshot of the plan.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const { id } = req.params

  await service.deleteMembershipPlans([id])

  res.json({ id, object: "membership_plan", deleted: true })
}
