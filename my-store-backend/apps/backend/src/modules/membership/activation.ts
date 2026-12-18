import { MedusaContainer } from "@medusajs/framework/types"

import { MEMBERSHIP_MODULE } from "./index"
import MembershipModuleService from "./service"
import {
  DEFAULT_MEMBERSHIP_PLAN,
  addDays,
  buildPromoCode,
  normalizeVoucherTemplates,
} from "./helpers"
import { createVoucherPromotion, retrievePromotion } from "./promotions"

type Logger = {
  info: (message: string) => void
  warn: (message: string) => void
}

/**
 * Ensures the default VIP plan exists. Idempotent: it only inserts the plan
 * when no plan with the same name is present. Used by the seed script and as a
 * safety net so the storefront always has something to show.
 */
export const ensureDefaultPlan = async (container: MedusaContainer) => {
  const service = container.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const existing = await service.listMembershipPlans({}, { take: 1 })
  if (existing.length > 0) {
    return existing[0]
  }

  const [plan] = await service.createMembershipPlans([
    {
      name: DEFAULT_MEMBERSHIP_PLAN.name,
      description: DEFAULT_MEMBERSHIP_PLAN.description,
      price: DEFAULT_MEMBERSHIP_PLAN.price,
      duration_days: DEFAULT_MEMBERSHIP_PLAN.duration_days,
      benefits: DEFAULT_MEMBERSHIP_PLAN.benefits as unknown as Record<
        string,
        unknown
      >,
      voucher_templates:
        DEFAULT_MEMBERSHIP_PLAN.voucher_templates as unknown as Record<
          string,
          unknown
        >,
      is_active: true,
      sort_order: 0,
    },
  ])

  return plan
}

/**
 * Marks a membership as paid: sets it active, stamps the validity window and
 * issues the bundled vouchers — each backed by a real Medusa promotion.
 * Idempotent: re-activating an active membership is a no-op so a duplicate
 * webhook can never double-issue vouchers.
 */
export const activateMembership = async (
  container: MedusaContainer,
  membershipId: string,
  logger?: Logger
) => {
  const service = container.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const [membership] = await service.listCustomerMemberships(
    { id: membershipId },
    { take: 1 }
  )

  if (!membership) {
    return null
  }

  if (membership.status === "active") {
    return membership
  }

  const [plan] = membership.plan_id
    ? await service.listMembershipPlans({ id: membership.plan_id }, { take: 1 })
    : []

  const templates = normalizeVoucherTemplates(plan?.voucher_templates)
  const now = new Date()
  const durationDays = plan?.duration_days ?? 30
  const expiresAt = addDays(now, durationDays)

  const [updated] = await service.updateCustomerMemberships([
    {
      id: membership.id,
      status: "active",
      started_at: now,
      expires_at: expiresAt,
    },
  ])

  // Only issue vouchers the first time this membership becomes active.
  const issued = await service.listCustomerVouchers(
    { membership_id: membership.id },
    { take: 1 }
  )

  if (issued.length === 0) {
    for (let index = 0; index < templates.length; index++) {
      const template = templates[index]

      let promotionId: string | null = null
      let code = ""

      // A template picked from the Promotions dashboard reuses that promotion
      // (keeping its code, target and rules); only templates without a source
      // fall back to minting a fresh promotion with a generated code.
      if (template.promotion_id) {
        const linked = await retrievePromotion(container, template.promotion_id)
        if (linked?.code) {
          promotionId = linked.id
          code = linked.code
        }
      }

      if (!promotionId) {
        code = buildPromoCode(
          template.discount_type,
          template.discount_value,
          `${membership.id}:${index}`
        )

        promotionId = await createVoucherPromotion(
          container,
          {
            code,
            title: template.title,
            discountType: template.discount_type,
            discountValue: template.discount_value,
            target: "member",
          },
          logger
        )
      }

      await service.createCustomerVouchers([
        {
          customer_id: membership.customer_id,
          membership_id: membership.id,
          promo_code: code,
          title: template.title,
          description: template.description ?? null,
          discount_type: template.discount_type,
          discount_value: template.discount_value,
          min_purchase: template.min_purchase ?? null,
          status: "available",
          promotion_id: promotionId,
          expires_at: addDays(now, template.valid_days ?? durationDays),
        },
      ])
    }
  }

  return updated
}

/**
 * Marks the customer's vouchers whose promo code was used on an order as
 * "used" so they can't be redeemed twice.
 */
export const markVouchersUsed = async (
  container: MedusaContainer,
  customerId: string,
  promoCodes: string[]
): Promise<number> => {
  if (!customerId || promoCodes.length === 0) {
    return 0
  }

  const service = container.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const vouchers = await service.listCustomerVouchers({
    customer_id: customerId,
    promo_code: promoCodes,
    status: "available",
  })

  if (vouchers.length === 0) {
    return 0
  }

  const now = new Date()

  await service.updateCustomerVouchers(
    vouchers.map((voucher) => ({
      id: voucher.id,
      status: "used",
      used_at: now,
    }))
  )

  return vouchers.length
}
