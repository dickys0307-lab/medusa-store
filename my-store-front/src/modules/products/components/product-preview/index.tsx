import { getProductPrice } from "@lib/util/get-product-price"
import { getProductRibbonMap } from "@lib/data/flash-sale"
import { RIBBON_PRESETS } from "@lib/util/ribbon"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"
import PreviewPrice from "./price"
import AddToCartButton from "./quick-add"
import {
  BRAND_GOLD,
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SAND,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"

// Presentational star rating removed: the storefront only renders real product
// data, so no synthetic review counts are shown.

export default async function ProductPreview({
  product,
  isFeatured,
  region,
  variant = "default",
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
  /** "compact" = slimmer card used by dense rails (e.g. the Flash Sale slider). */
  variant?: "default" | "compact"
}) {
  const compact = variant === "compact"
  const { cheapestPrice } = getProductPrice({ product })

  const countryCode = region?.countries?.[0]?.iso_2 ?? ""

  const variants = (product.variants ?? []) as any[]
  const pricedVariant = variants
    .filter((variant) => !!variant.calculated_price)
    .sort(
      (a, b) =>
        a.calculated_price.calculated_amount -
        b.calculated_price.calculated_amount
    )[0]

  const addableVariant = pricedVariant ?? variants[0]
  const quickAddVariantId = addableVariant?.id ?? null

  // Listings don't always request inventory fields (e.g. the home page only
  // asks for calculated prices), so a missing quantity must NOT be treated as
  // "out of stock" — that would disable the quick-add button on every product
  // that manages inventory. Only an explicit 0 marks the variant as sold out.
  const inStock =
    !addableVariant?.manage_inventory ||
    addableVariant?.inventory_quantity == null ||
    addableVariant.inventory_quantity > 0

  const onSale = cheapestPrice?.price_type === "sale"

  // Live ribbon from the backend Flash Sale module (Flash Sale / Hot Sale /
  // Top Pick). The map is request-cached so this costs nothing per card.
  const ribbonMap = await getProductRibbonMap()
  const ribbon = ribbonMap[product.id] ?? null
  const ribbonPreset = ribbon ? RIBBON_PRESETS[ribbon.type] : null

  const primaryImage = product.thumbnail || product.images?.[0]?.url
  const hoverImage = (product.images ?? [])
    .map((image: any) => image?.url)
    .find((url: string | undefined) => url && url !== primaryImage)

  // A product is "new" when it was published within the last 45 days.
  const isNew = product.created_at
    ? Date.now() - new Date(product.created_at).getTime() <
      1000 * 60 * 60 * 24 * 45
    : false

  const flashLabel =
    ribbon?.type === "flash_sale" && cheapestPrice?.percentage_diff
      ? `FLASH SALE · ${cheapestPrice.percentage_diff}%`
      : ribbonPreset?.label

  const badge = !inStock
    ? {
        label: "Sold out",
        background: BRAND_WARM_GRAY,
        color: BRAND_SLATE,
        border: BRAND_WARM_GRAY,
      }
    : ribbonPreset
    ? {
        label: flashLabel,
        background: ribbonPreset.background,
        color: ribbonPreset.color,
        border: ribbonPreset.border,
      }
    : onSale
    ? {
        label: "Sale",
        background: BRAND_GOLD,
        color: BRAND_NAVY,
        border: BRAND_GOLD,
      }
    : isNew
    ? { label: "New", background: BRAND_NAVY, color: "#FFFFFF", border: BRAND_NAVY }
    : isFeatured
    ? {
        label: "Featured",
        background: BRAND_NAVY,
        color: "#FFFFFF",
        border: BRAND_NAVY,
      }
    : null

  const isFlashRibbon = ribbon?.type === "flash_sale" && !!ribbonPreset

  return (
    <div
      className={`group relative flex h-full flex-col overflow-hidden border bg-white transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_28px_54px_-32px_rgba(15,59,89,0.55)] ${
        compact ? "rounded-[16px]" : "rounded-[20px]"
      }`}
      style={{ borderColor: BRAND_WARM_GRAY }}
      data-testid="product-wrapper"
    >
      {/* Whole-card link overlay — keeps the entire card clickable. */}
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        aria-label={product.title}
        className="absolute inset-0 z-0"
        data-testid="product-link"
      />

      <div className="pointer-events-none relative z-0 overflow-hidden bg-[#F2F6FA]">
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          hoverImage={hoverImage}
          alt={product.title}
          size="square"
          className={compact ? "!aspect-square" : "!aspect-[4/5]"}
        />

        <div
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          style={{
            background:
              "linear-gradient(to top, rgba(15,59,89,0.18), rgba(15,59,89,0) 55%)",
          }}
          aria-hidden
        />

        {badge && (
          <span
            className={`absolute inline-flex items-center gap-1 rounded-circle font-semibold uppercase shadow-sm ${
              compact
                ? "left-2 top-2 px-2 py-0.5 text-[7px] tracking-[0.14em]"
                : "left-3 top-3 px-2.5 py-1 text-[8px] tracking-[0.16em]"
            }`}
            style={{
              backgroundColor: badge.background,
              color: badge.color,
              border: `1px solid ${badge.border}`,
              boxShadow: isFlashRibbon
                ? "0 12px 24px -12px rgba(219,161,44,0.95)"
                : undefined,
            }}
          >
            {badge.label}
          </span>
        )}

        {!compact && (
          <span
            className="absolute right-3 top-3 inline-flex h-8 w-8 translate-y-1 items-center justify-center rounded-circle bg-white/90 opacity-0 shadow-sm backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
            style={{ color: BRAND_NAVY }}
            aria-hidden
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </span>
        )}
      </div>

      <div
        className={`pointer-events-none relative z-0 flex flex-1 flex-col ${
          compact ? "gap-y-1 p-3" : "gap-y-1.5 p-4"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <p
            className={`line-clamp-2 font-semibold leading-snug ${
              compact ? "min-h-[2.2em] text-[12px]" : "min-h-[2.4em] text-[13px]"
            }`}
            style={{ color: BRAND_NAVY }}
            data-testid="product-title"
            title={product.title}
          >
            {product.title}
          </p>
        </div>

        <div
          className={`mt-auto flex items-end justify-between gap-2 ${
            compact ? "pt-1.5" : "pt-2"
          }`}
        >
          <div className="flex items-baseline gap-x-2">
            {cheapestPrice && <PreviewPrice price={cheapestPrice} />}
          </div>

          <span
            className={`rounded-circle font-medium uppercase ${
              compact
                ? "px-1.5 py-0.5 text-[7px] tracking-[0.12em]"
                : "px-2 py-1 text-[8px] tracking-[0.14em]"
            }`}
            style={{
              backgroundColor: inStock ? BRAND_SAND : BRAND_MIST,
              color: inStock ? "#5E4513" : BRAND_SLATE,
            }}
          >
            {inStock ? "In stock" : "Sold out"}
          </span>
        </div>
      </div>

      <div className={`relative z-10 ${compact ? "px-3 pb-3" : "px-4 pb-4"}`}>
        <AddToCartButton
          variantId={inStock ? quickAddVariantId : null}
          countryCode={countryCode}
          compact={compact}
        />
      </div>
    </div>
  )
}
