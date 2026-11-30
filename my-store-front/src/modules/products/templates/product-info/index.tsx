import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BRAND_NAVY, BRAND_SLATE } from "@lib/brand"
import { getProductRibbonMap } from "@lib/data/flash-sale"
import { RIBBON_PRESETS } from "@lib/util/ribbon"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
}

const ProductInfo = async ({ product }: ProductInfoProps) => {
  const ribbonMap = await getProductRibbonMap()
  const ribbon = ribbonMap[product.id] ?? null
  const ribbonPreset = ribbon ? RIBBON_PRESETS[ribbon.type] : null

  return (
    <div id="product-info" className="flex flex-col gap-y-3">
      {ribbonPreset && (
        <span
          className="inline-flex w-fit items-center gap-1.5 rounded-circle px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] shadow-sm"
          style={{
            backgroundColor: ribbonPreset.background,
            color: ribbonPreset.color,
            border: `1px solid ${ribbonPreset.border}`,
          }}
          data-testid="product-ribbon"
        >
          {ribbon?.label?.trim() || ribbonPreset.label}
        </span>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="brand-eyebrow">The collection</span>
        {product.collection && (
          <>
            <span className="h-1 w-1 rounded-circle bg-[#DBA12C]" aria-hidden />
            <LocalizedClientLink
              href={`/collections/${product.collection.handle}`}
              className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5B7080] transition-colors hover:text-[#0F3B59]"
            >
              {product.collection.title}
            </LocalizedClientLink>
          </>
        )}
      </div>

      <h1
        className="text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.02em] small:text-[2.5rem]"
        style={{ color: BRAND_NAVY }}
        data-testid="product-title"
      >
        {product.title}
      </h1>

      {product.description && (
        <p
          className="line-clamp-3 max-w-md text-sm leading-6"
          style={{ color: BRAND_SLATE }}
        >
          {product.description}
        </p>
      )}
    </div>
  )
}

export default ProductInfo
