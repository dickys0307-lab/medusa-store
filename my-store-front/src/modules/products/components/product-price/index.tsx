"use client"

import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import { BRAND_NAVY, BRAND_SLATE } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

export default function ProductPrice({
  product,
  variant,
}: {
  product: HttpTypes.StoreProduct
  variant?: HttpTypes.StoreProductVariant
}) {
  const t = useTranslations()
  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId: variant?.id,
  })

  const selectedPrice = variant ? variantPrice : cheapestPrice

  if (!selectedPrice) {
    return <div className="block w-32 h-9 bg-gray-100 animate-pulse" />
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {!variant && (
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: BRAND_SLATE }}
          >
            {t.product.from}
          </span>
        )}
        <span
          className="text-[1.65rem] font-semibold tracking-tight"
          style={{ color: BRAND_NAVY }}
          data-testid="product-price"
          data-value={selectedPrice.calculated_price_number}
        >
          {selectedPrice.calculated_price}
        </span>
        {selectedPrice.price_type === "sale" && (
          <span className="brand-badge-gold">
            {format(t.product.savePercent, {
              percent: selectedPrice.percentage_diff,
            })}
          </span>
        )}
      </div>
      {selectedPrice.price_type === "sale" && (
        <span
          className="text-xs line-through"
          style={{ color: BRAND_SLATE }}
          data-testid="original-product-price"
          data-value={selectedPrice.original_price_number}
        >
          {selectedPrice.original_price}
        </span>
      )}
    </div>
  )
}
