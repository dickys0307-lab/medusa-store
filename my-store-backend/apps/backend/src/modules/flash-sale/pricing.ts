import { MedusaContainer } from "@medusajs/framework/types"
import {
  createPriceListsWorkflow,
  deletePriceListsWorkflow,
} from "@medusajs/medusa/core-flows"

/**
 * Amounts are stored in the smallest currency unit. IDR has no decimals, so the
 * value the admin types is used as-is (e.g. 75000 => Rp 75.000).
 */
export const FLASH_SALE_CURRENCY = "idr"

type CreatePriceListInput = {
  variant_id: string
  amount: number
  title: string
  status: "active" | "draft"
  currency_code?: string
  starts_at?: string | null
  ends_at?: string | null
}

/**
 * Creates a native Medusa "sale" price list for a single variant. Because the
 * price list is a first-class pricing entity, the discounted amount is honoured
 * everywhere the variant is priced — product cards, cart, and checkout — so the
 * storefront price can never drift from the price the customer is charged.
 */
export const createFlashSalePriceList = async (
  container: MedusaContainer,
  input: CreatePriceListInput
): Promise<string | null> => {
  if (!input.variant_id || !input.amount || input.amount <= 0) {
    return null
  }

  const { result } = await createPriceListsWorkflow(container).run({
    input: {
      price_lists_data: [
        {
          title: input.title,
          description:
            "Norda flash sale — dikelola dari halaman Admin Flash Sale.",
          status: input.status,
          starts_at: input.starts_at ?? null,
          ends_at: input.ends_at ?? null,
          rules: {},
          prices: [
            {
              amount: input.amount,
              currency_code: input.currency_code ?? FLASH_SALE_CURRENCY,
              variant_id: input.variant_id,
            },
          ],
        },
      ],
    },
  })

  return result?.[0]?.id ?? null
}

export const deleteFlashSalePriceList = async (
  container: MedusaContainer,
  priceListId?: string | null
): Promise<void> => {
  if (!priceListId) {
    return
  }

  try {
    await deletePriceListsWorkflow(container).run({
      input: { ids: [priceListId] },
    })
  } catch {
    // The price list was already removed — nothing left to clean up.
  }
}
