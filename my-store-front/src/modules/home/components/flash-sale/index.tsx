import { HttpTypes } from "@medusajs/types"

import ProductPreview from "@modules/products/components/product-preview"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { listFlashSaleItems } from "@lib/data/flash-sale"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { normalizeRibbonType } from "@lib/util/ribbon"
import { BRAND_GOLD, BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"
import FlashSaleCountdown from "./countdown"
import FlashSaleTrack from "./track"

const LightningIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12l1-8.5Z" />
  </svg>
)

/**
 * Homepage Flash Sale band shown directly beneath the hero. Renders only when
 * the backend Flash Sale module returns at least one active `flash_sale` entry
 * that maps to a live product — so the section never appears empty or fake.
 * Prices come from the synced Medusa price lists (strike-through automatic).
 */
export default async function FlashSaleSection({
  countryCode,
}: {
  countryCode: string
}) {
  const { t } = await getServerTranslations()

  let region: HttpTypes.StoreRegion | null = null
  try {
    region = (await getRegion(countryCode)) ?? null
  } catch {
    region = null
  }

  if (!region) {
    return null
  }

  const activeRegion = region

  const flashItems = (await listFlashSaleItems()).filter(
    (item) => normalizeRibbonType(item.type) === "flash_sale"
  )

  const productIds = Array.from(
    new Set(flashItems.map((item) => item.product_id).filter(Boolean))
  )

  if (!productIds.length) {
    return null
  }

  let products: HttpTypes.StoreProduct[] = []
  try {
    const { response } = await listProducts({
      countryCode,
      queryParams: {
        id: productIds,
        limit: productIds.length,
        fields:
          "*variants.calculated_price,+variants.inventory_quantity,*variants.images",
      },
    })
    products = response.products ?? []
  } catch {
    products = []
  }

  if (!products.length) {
    return null
  }

  // Urgent first: order by the soonest sale end so the fastest-expiring items
  // lead the row. Products without an end date fall to the back.
  const endsByProduct = new Map<string, string>()
  for (const item of flashItems) {
    if (!item.ends_at) {
      continue
    }
    const current = endsByProduct.get(item.product_id)
    if (!current || item.ends_at < current) {
      endsByProduct.set(item.product_id, item.ends_at)
    }
  }

  const ordered = [...products].sort((a, b) => {
    const aEnd = endsByProduct.get(a.id)
    const bEnd = endsByProduct.get(b.id)
    if (aEnd && bEnd) return aEnd.localeCompare(bEnd)
    if (aEnd) return -1
    if (bEnd) return 1
    return 0
  })

  const soonestEnd = Array.from(endsByProduct.values()).sort()[0] ?? null

  return (
    <section className="w-full bg-white" data-testid="flash-sale-section">
      <div className="content-container py-8 small:py-10">
        <div
          className="overflow-hidden rounded-[22px] border bg-white shadow-[0_28px_64px_-58px_rgba(15,59,89,0.5)]"
          style={{ borderColor: BRAND_WARM_GRAY }}
        >
          {/* Slim navy bar: icon + title on the left, countdown + action on the right */}
          <div
            className="flex flex-col gap-3 px-4 py-3 small:flex-row small:items-center small:justify-between small:px-5"
            style={{ backgroundColor: BRAND_NAVY }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-circle"
                style={{ backgroundColor: BRAND_GOLD, color: BRAND_NAVY }}
              >
                <LightningIcon />
              </span>
              <h2 className="text-base font-semibold tracking-tight text-white small:text-lg">
                {t.home.flashSale}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {soonestEnd && <FlashSaleCountdown endsAt={soonestEnd} />}
              <LocalizedClientLink
                href="/store"
                className="inline-flex h-9 items-center gap-2 rounded-circle px-4 text-[10px] font-semibold uppercase tracking-[0.16em] transition-all duration-300 hover:-translate-y-0.5"
                style={{ backgroundColor: BRAND_GOLD, color: BRAND_NAVY }}
              >
                {t.home.shopAllDeals}
              </LocalizedClientLink>
            </div>
          </div>

          {/* Horizontal rail — products slide sideways instead of wrapping. */}
          <FlashSaleTrack>
            {ordered.map((product) => (
              <div
                key={product.id}
                className="w-[46%] shrink-0 snap-start xsmall:w-[31%] small:w-[23%] medium:w-[15.4%]"
              >
                <ProductPreview
                  product={product}
                  region={activeRegion}
                  variant="compact"
                />
              </div>
            ))}
          </FlashSaleTrack>
        </div>
      </div>
    </section>
  )
}
