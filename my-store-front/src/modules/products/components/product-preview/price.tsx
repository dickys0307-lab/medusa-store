import { VariantPrice } from "types/global"
import { BRAND_NAVY, BRAND_SLATE } from "@lib/brand"

export default async function PreviewPrice({ price }: { price: VariantPrice }) {
  if (!price) {
    return null
  }

  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      {price.price_type === "sale" && (
        <span
          className="text-[11px] line-through"
          style={{ color: BRAND_SLATE }}
          data-testid="original-price"
        >
          {price.original_price}
        </span>
      )}
      <span
        className="text-sm font-semibold tracking-tight"
        style={{ color: BRAND_NAVY }}
        data-testid="price"
      >
        {price.calculated_price}
      </span>
    </span>
  )
}
