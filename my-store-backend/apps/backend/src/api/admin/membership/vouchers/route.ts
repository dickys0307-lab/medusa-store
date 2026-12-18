import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"
import {
  normalizeVoucherTemplates,
  readPromotionTarget,
  type VoucherDiscountType,
  type VoucherTarget,
} from "../../../../modules/membership/helpers"
import {
  describePromotionDiscount,
  listPromotions,
  type AdminPromotionShape,
} from "../../../../modules/membership/promotions"

type CustomerRow = {
  id: string
  email?: string | null
  first_name?: string | null
  last_name?: string | null
}

/** A voucher currently attached to a VIP plan, resolved against Promotions. */
type PlanVoucher = {
  title: string
  description: string | null
  discount_type: VoucherDiscountType
  discount_value: number
  min_purchase: number | null
  valid_days: number
  promotion_id: string | null
  code: string | null
  target_audience: VoucherTarget
  status: string
}

type PlanVoucherGroup = {
  plan_id: string
  plan_name: string
  is_active: boolean
  vouchers: PlanVoucher[]
}

/**
 * GET /admin/membership/vouchers
 *
 * Powers the Membership "Voucher" tab. Returns:
 *  - `plans`: the vouchers currently configured on each VIP plan, resolved
 *    against Promotions so the tab always mirrors the "Paket VIP" form.
 *  - `vouchers`: vouchers already issued to customers, enriched with the
 *    holder's contact details.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const [plans, vouchers, promotions] = await Promise.all([
    service.listMembershipPlans(
      {},
      { order: { sort_order: "ASC", created_at: "ASC" }, take: 100 }
    ),
    service.listCustomerVouchers(
      {},
      { order: { created_at: "DESC" }, take: 200 }
    ),
    listPromotions(req.scope),
  ])

  const promotionsById = new Map<string, AdminPromotionShape>(
    promotions.map((promotion) => [promotion.id, promotion])
  )

  const planGroups: PlanVoucherGroup[] = plans.map((plan) => {
    const templates = normalizeVoucherTemplates(plan.voucher_templates)

    const planVouchers: PlanVoucher[] = templates.map((template) => {
      const promotion = template.promotion_id
        ? promotionsById.get(template.promotion_id)
        : undefined
      const derived = promotion ? describePromotionDiscount(promotion) : null

      return {
        title: template.title,
        description: template.description ?? null,
        discount_type: derived?.discount_type ?? template.discount_type,
        discount_value: derived?.discount_value ?? template.discount_value,
        min_purchase: template.min_purchase ?? null,
        valid_days: template.valid_days ?? plan.duration_days ?? 30,
        promotion_id: template.promotion_id ?? null,
        code: promotion?.code ?? null,
        target_audience: promotion
          ? readPromotionTarget(promotion.metadata)
          : "member",
        status: promotion?.status ?? "active",
      }
    })

    return {
      plan_id: plan.id,
      plan_name: plan.name,
      is_active: plan.is_active,
      vouchers: planVouchers,
    }
  })

  const customerIds = [
    ...new Set(vouchers.map((voucher) => voucher.customer_id).filter(Boolean)),
  ] as string[]

  let customers: CustomerRow[] = []

  if (customerIds.length > 0) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "first_name", "last_name"],
      filters: { id: customerIds },
    })
    customers = (data ?? []) as CustomerRow[]
  }

  const issued = vouchers.map((voucher) => ({
    ...voucher,
    customer:
      customers.find((customer) => customer.id === voucher.customer_id) ?? null,
  }))

  res.json({
    plans: planGroups,
    vouchers: issued,
    count: issued.length,
  })
}
