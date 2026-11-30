import { MedusaContainer } from "@medusajs/framework/types"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"

import type { VoucherDiscountType } from "./helpers"

const CURRENCY = "idr"

type ApplicationMethod = {
  type: "fixed" | "percentage"
  target_type: "items" | "shipping_methods"
  allocation: "each" | "across"
  value: number
  currency_code?: string
  max_amount?: number
}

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
  },
  logger?: { warn: (message: string) => void }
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
