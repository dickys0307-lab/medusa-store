import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import { ensureDefaultPlan } from "../../../../modules/membership/activation"
import { normalizeVoucherTemplates, toNumber } from "../../../../modules/membership/helpers"
import { resolveVoucherTemplatesFromPromotions } from "../../../../modules/membership/promotions"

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

export const toPromotionIdList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map((entry) => String(entry)).filter((entry) => entry.length > 0)
    : []

/**
 * Resolves the plan's voucher templates from either the picked promotion ids
 * (new Membership picker) or a raw `voucher_templates` payload (legacy JSON),
 * so existing plans keep working while new plans use Promotions as the source.
 *
 * When promotion ids are picked, any hand-written template that predates the
 * picker (i.e. has no `promotion_id`) is preserved so editing a legacy plan can
 * never silently drop the vouchers it already had.
 */
export const resolveVoucherTemplates = async (
  scope: MedusaRequest["scope"],
  body: PlanBody
): Promise<unknown> => {
  if (body.voucher_promotion_ids === undefined) {
    return body.voucher_templates
  }

  const fromPromotions = await resolveVoucherTemplatesFromPromotions(
    scope,
    toPromotionIdList(body.voucher_promotion_ids)
  )

  const legacy = normalizeVoucherTemplates(body.voucher_templates).filter(
    (template) => !template.promotion_id
  )

  return [...fromPromotions, ...legacy]
}

export const buildPlanRecord = (body: PlanBody): Record<string, unknown> => {
  const name = (body.name ?? "").trim()

  if (!name) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nama paket membership wajib diisi."
    )
  }

  const templates = normalizeVoucherTemplates(body.voucher_templates)
  const benefits = Array.isArray(body.benefits)
    ? body.benefits.map((item) => String(item)).filter((item) => item.length > 0)
    : []

  return {
    name,
    description: body.description ?? null,
    price: toNumber(body.price) ?? 0,
    duration_days: toNumber(body.duration_days) ?? 30,
    benefits: benefits as unknown as Record<string, unknown>,
    voucher_templates: templates as unknown as Record<string, unknown>,
    is_active: body.is_active ?? true,
    sort_order: toNumber(body.sort_order) ?? 0,
  }
}

/**
 * GET /admin/membership/plans
 * Lists every VIP plan (active and inactive) for the admin dashboard.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  await ensureDefaultPlan(req.scope)

  const plans = await service.listMembershipPlans(
    {},
    { order: { sort_order: "ASC", created_at: "ASC" }, take: 100 }
  )

  res.json({ plans, count: plans.length })
}

/**
 * POST /admin/membership/plans
 * Creates a new VIP plan.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)
  const body = (req.body ?? {}) as PlanBody

  const voucherTemplates = await resolveVoucherTemplates(req.scope, body)
  const record = buildPlanRecord({ ...body, voucher_templates: voucherTemplates })

  const [plan] = await service.createMembershipPlans([record])

  res.status(201).json({ plan })
}
