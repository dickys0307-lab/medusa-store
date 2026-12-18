import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"

import {
  PROMOTION_TARGET_KEY,
  readPromotionTarget,
  normalizeDiscountType,
  toNumber,
  type VoucherDiscountType,
  type VoucherTarget,
  type VoucherTemplate,
} from "./helpers"

const CURRENCY = "idr"

type ApplicationMethod = {
  type: "fixed" | "percentage"
  target_type: "items" | "shipping_methods"
  allocation: "each" | "across"
  value: number
  currency_code?: string
  max_amount?: number
}

/** Fields pulled from the Promotions module for the membership integration. */
const PROMOTION_FIELDS = [
  "id",
  "code",
  "status",
  "is_automatic",
  "metadata",
  "application_method.type",
  "application_method.value",
  "application_method.target_type",
  "application_method.max_amount",
]

export type AdminPromotionShape = {
  id: string
  code: string | null
  status?: string | null
  is_automatic?: boolean | null
  metadata?: Record<string, unknown> | null
  application_method?: {
    type?: string | null
    value?: number | null
    target_type?: string | null
    max_amount?: number | null
  } | null
}

/** A promotion option surfaced to the Membership voucher picker. */
export type VoucherPromotionOption = {
  id: string
  code: string
  target_audience: VoucherTarget
  discount_type: VoucherDiscountType
  discount_value: number
  status: string
}

type Logger = { warn: (message: string) => void }

/**
 * Translates a voucher definition into a Medusa promotion `application_method`.
 *
 *  - percentage / fixed  -> discounts the product subtotal ("items").
 *  - free_shipping       -> discounts the shipping method, capped at
 *                           `discount_value` via `max_amount`.
 */
const buildApplicationMethod = (
  discountType: VoucherDiscountType,
  discountValue: number
): ApplicationMethod => {
  if (discountType === "free_shipping") {
    return {
      type: "fixed",
      target_type: "shipping_methods",
      allocation: "across",
      value: discountValue,
      currency_code: CURRENCY,
      max_amount: discountValue,
    }
  }

  if (discountType === "percentage") {
    return {
      type: "percentage",
      target_type: "items",
      allocation: "each",
      value: discountValue,
    }
  }

  return {
    type: "fixed",
    target_type: "items",
    allocation: "each",
    value: discountValue,
    currency_code: CURRENCY,
  }
}

/**
 * Registers a real Medusa promotion for a voucher code so the code is honoured
 * by the cart, checkout and payment providers (the charged amount genuinely
 * drops). Returns the promotion id, or `null` when the promotions engine
 * rejects the payload — the caller keeps the wallet entry either way.
 */
export const createVoucherPromotion = async (
  container: MedusaContainer,
  input: {
    code: string
    title: string
    discountType: VoucherDiscountType
    discountValue: number
    target?: VoucherTarget
  },
  logger?: Logger
): Promise<string | null> => {
  try {
    const { result } = await createPromotionsWorkflow(container).run({
      input: {
        promotionsData: [
          {
            code: input.code,
            type: "standard",
            status: "active",
            is_automatic: false,
            application_method: buildApplicationMethod(
              input.discountType,
              input.discountValue
            ),
            metadata: {
              [PROMOTION_TARGET_KEY]: input.target ?? "member",
            },
          },
        ],
      },
    })

    return result?.[0]?.id ?? null
  } catch (error) {
    logger?.warn(
      `[membership] Could not create the promotion for voucher ${input.code}: ${
        (error as Error)?.message
      }`
    )
    return null
  }
}

/** Reads every promotion through the query graph (metadata included). */
export const listPromotions = async (
  container: MedusaContainer,
  logger?: Logger
): Promise<AdminPromotionShape[]> => {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "promotion",
      fields: PROMOTION_FIELDS,
      pagination: { take: 300, skip: 0 },
    })

    return (data ?? []) as AdminPromotionShape[]
  } catch (error) {
    logger?.warn(
      `[membership] Could not list promotions: ${(error as Error)?.message}`
    )
    return []
  }
}

/** Retrieves a single promotion through the query graph. */
export const retrievePromotion = async (
  container: MedusaContainer,
  id: string
): Promise<AdminPromotionShape | null> => {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "promotion",
      fields: PROMOTION_FIELDS,
      filters: { id },
    })

    return ((data ?? [])[0] as AdminPromotionShape) ?? null
  } catch {
    return null
  }
}

/** Retrieves a single promotion by its code, used by the storefront guard. */
export const retrievePromotionByCode = async (
  container: MedusaContainer,
  code: string
): Promise<AdminPromotionShape | null> => {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "promotion",
      fields: PROMOTION_FIELDS,
      filters: { code },
    })

    return ((data ?? [])[0] as AdminPromotionShape) ?? null
  } catch {
    return null
  }
}

/**
 * Derives the voucher discount shape from a promotion's application method.
 *  - shipping target  -> free_shipping (capped at `max_amount`).
 *  - percentage type  -> percentage.
 *  - otherwise        -> fixed amount.
 */
export const describePromotionDiscount = (
  promotion: AdminPromotionShape
): { discount_type: VoucherDiscountType; discount_value: number } => {
  const method = promotion.application_method ?? {}
  const value = toNumber(method.value) ?? 0

  if (method.target_type === "shipping_methods") {
    return {
      discount_type: "free_shipping",
      discount_value: toNumber(method.max_amount) ?? value,
    }
  }

  if (method.type === "percentage") {
    return { discount_type: "percentage", discount_value: value }
  }

  return {
    discount_type: normalizeDiscountType(method.type ?? "fixed"),
    discount_value: value,
  }
}

/** Maps a Promotions entry into a Membership voucher template snapshot. */
export const promotionToVoucherTemplate = (
  promotion: AdminPromotionShape
): VoucherTemplate | null => {
  if (!promotion?.id || !promotion.code) {
    return null
  }

  const { discount_type, discount_value } = describePromotionDiscount(promotion)

  if (discount_value <= 0) {
    return null
  }

  return {
    title: promotion.code,
    description: null,
    discount_type,
    discount_value,
    min_purchase: null,
    valid_days: 30,
    promotion_id: promotion.id,
  }
}

/**
 * Lists promotions eligible to be bundled into a VIP plan, i.e. those whose
 * target is `member` or `both`. Returned in a UI-friendly shape.
 */
export const listMemberVoucherPromotions = async (
  container: MedusaContainer,
  logger?: Logger
): Promise<VoucherPromotionOption[]> => {
  const promotions = await listPromotions(container, logger)

  return promotions
    .map((promotion): VoucherPromotionOption | null => {
      const target = readPromotionTarget(promotion.metadata)
      if (target !== "member" && target !== "both") {
        return null
      }
      if (!promotion.code) {
        return null
      }

      const { discount_type, discount_value } = describePromotionDiscount(promotion)

      return {
        id: promotion.id,
        code: promotion.code,
        target_audience: target,
        discount_type,
        discount_value,
        status: promotion.status ?? "active",
      }
    })
    .filter((entry): entry is VoucherPromotionOption => entry !== null)
}

/**
 * Turns the promotion ids picked in the Membership dashboard into voucher
 * template snapshots, so the plan keeps the exact benefits the admin selected.
 */
export const resolveVoucherTemplatesFromPromotions = async (
  container: MedusaContainer,
  promotionIds: string[],
  logger?: Logger
): Promise<VoucherTemplate[]> => {
  if (promotionIds.length === 0) {
    return []
  }

  const promotions = await listPromotions(container, logger)
  const byId = new Map(promotions.map((promotion) => [promotion.id, promotion]))

  return promotionIds
    .map((id) => byId.get(id))
    .map((promotion) =>
      promotion ? promotionToVoucherTemplate(promotion) : null
    )
    .filter((entry): entry is VoucherTemplate => entry !== null)
}
