import { HttpTypes } from "@medusajs/types"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getRegion } from "@lib/data/regions"
import { listCategories } from "@lib/data/categories"
import { listProducts } from "@lib/data/products"
import { getProductPrice } from "@lib/util/get-product-price"
import {
  BRAND_GOLD,
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  STOREFRONT_NAME,
  STOREFRONT_TAGLINE,
} from "@lib/brand"
import HeroProductSlider, { HeroProduct } from "./hero-product-slider"

const ArrowRight = ({ className }: { className?: string }) => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/** Honest, factual store promises — no fabricated metrics. */
const HERO_HIGHLIGHTS = [
  { label: "Authentic Quality" },
  { label: "Nationwide Shipping · J&T / JNE / Sicepat" },
  { label: "Secure Payment · Midtrans & Xendit" },
]

/**
 * Compact, elevated hero banner sized to fit above the fold on a standard
 * laptop. Every number and label comes from the live Medusa catalogue, and the
 * product showcase is a two-per-row slider built from real products.
 */
export default async function Hero({ countryCode }: { countryCode: string }) {
  let region: HttpTypes.StoreRegion | null = null
  let products: HttpTypes.StoreProduct[] = []
  let totalProductsCount = 0
  let totalCategoriesCount = 0

  try {
    region = (await getRegion(countryCode)) ?? null
  } catch {
    region = null
  }

  if (region) {
    try {
      const { response } = await listProducts({
        countryCode,
        queryParams: {
          limit: 8,
          fields:
            "*variants.calculated_price,+variants.inventory_quantity,*variants.images",
        },
      })
      products = response.products ?? []
      totalProductsCount = response.count ?? products.length
    } catch {
      products = []
    }
  }

  try {
    totalCategoriesCount = ((await listCategories()) ?? []).length
  } catch {
    totalCategoriesCount = 0
  }

  const showcase: HeroProduct[] = products.slice(0, 8).map((product) => {
    const { cheapestPrice } = getProductPrice({ product })

    return {
      id: product.id,
      handle: product.handle ?? "",
      title: product.title,
      image: product.thumbnail || product.images?.[0]?.url || null,
      price: cheapestPrice?.calculated_price ?? null,
    }
  })

  return (
    <section className="w-full bg-white">
      <div className="content-container pt-4 small:pt-6">
        <div
          className="relative overflow-hidden rounded-[26px] border bg-white shadow-[0_40px_90px_-55px_rgba(15,59,89,0.6)] ring-1 ring-black/[0.03] small:rounded-[32px]"
          style={{ borderColor: BRAND_WARM_GRAY }}
        >
          {/* Ambient geometry — navy + gold only, kept behind the content. */}
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <span
              className="absolute -left-24 -top-24 h-64 w-64 rounded-circle border"
              style={{ borderColor: `${BRAND_NAVY}12` }}
            />
            <span
              className="absolute right-1/3 top-6 h-36 w-36 rounded-circle border"
              style={{ borderColor: `${BRAND_GOLD}22` }}
            />
            <span
              className="absolute -right-16 bottom-20 h-56 w-56 rounded-full"
              style={{ backgroundColor: `${BRAND_MIST}80` }}
            />
            <span
              className="absolute left-1/2 top-8 h-2 w-2 rounded-circle"
              style={{ backgroundColor: BRAND_GOLD }}
            />
          </div>

          <div className="relative grid items-center gap-7 p-6 small:grid-cols-[1.05fr_0.95fr] small:gap-9 small:p-8 large:p-9">
            {/* Left — copywriting & calls to action */}
            <div className="relative z-10 flex max-w-xl flex-col">
              <span
                className="inline-flex w-fit items-center gap-2.5 rounded-circle border bg-white px-3.5 py-1.5 text-[9px] uppercase tracking-[0.26em] shadow-sm"
                style={{ borderColor: `${BRAND_GOLD}55`, color: BRAND_NAVY }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-circle"
                  style={{ backgroundColor: BRAND_GOLD }}
                />
                {STOREFRONT_NAME} · Curated Collection
              </span>

              <h1 className="mt-4 text-[1.85rem] font-semibold leading-[1.07] tracking-[-0.035em] text-black small:text-[2.35rem] large:text-[2.6rem]">
                {STOREFRONT_TAGLINE}
              </h1>

              <div className="mt-3 flex items-center gap-3">
                <span
                  className="h-px w-9"
                  style={{ backgroundColor: BRAND_GOLD }}
                />
                <span
                  className="text-[9px] uppercase tracking-[0.24em]"
                  style={{ color: BRAND_SLATE }}
                >
                  Considered design, everyday prices
                </span>
              </div>

              <p
                className="mt-3 max-w-lg text-[13px] leading-6"
                style={{ color: "#4E606B" }}
              >
                A curated edit of products built to last — clean lines, honest
                materials, and nothing you do not need. Sourced and shipped
                across Indonesia.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <LocalizedClientLink
                  href="/store"
                  className="group inline-flex h-11 items-center gap-2.5 rounded-circle px-6 text-sm font-semibold text-white shadow-[0_18px_34px_-20px_rgba(15,59,89,0.9)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_44px_-20px_rgba(15,59,89,0.85)] active:translate-y-0 active:scale-[0.98]"
                  style={{ backgroundColor: BRAND_NAVY }}
                >
                  Shop Now
                  <span className="flex h-6 w-6 items-center justify-center rounded-circle bg-white/10 transition-transform duration-300 group-hover:translate-x-1">
                    <ArrowRight />
                  </span>
                </LocalizedClientLink>

                <LocalizedClientLink
                  href="/collections"
                  className="group inline-flex h-11 items-center gap-2 rounded-circle border bg-white px-6 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F3B59] hover:text-white hover:shadow-[0_20px_38px_-24px_rgba(15,59,89,0.7)] active:translate-y-0 active:scale-[0.98]"
                  style={{ borderColor: BRAND_NAVY, color: BRAND_NAVY }}
                >
                  Explore Collections
                  <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
                </LocalizedClientLink>
              </div>

              {(totalProductsCount > 0 || totalCategoriesCount > 0) && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {totalProductsCount > 0 && (
                    <span
                      className="inline-flex items-center gap-2 rounded-circle border bg-white px-3.5 py-1.5 text-[10px] font-semibold"
                      style={{
                        borderColor: BRAND_WARM_GRAY,
                        color: BRAND_NAVY,
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-circle"
                        style={{ backgroundColor: BRAND_GOLD }}
                      />
                      {totalProductsCount} Curated Products
                    </span>
                  )}
                  {totalCategoriesCount > 0 && (
                    <span
                      className="inline-flex items-center gap-2 rounded-circle border bg-white px-3.5 py-1.5 text-[10px] font-semibold"
                      style={{
                        borderColor: BRAND_WARM_GRAY,
                        color: BRAND_NAVY,
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-circle"
                        style={{ backgroundColor: BRAND_GOLD }}
                      />
                      {totalCategoriesCount} Categories
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Right — live showcase, two products per row with smooth sliding */}
            <div className="relative z-10 w-full">
              {showcase.length > 0 ? (
                <HeroProductSlider products={showcase} />
              ) : (
                <div
                  className="flex min-h-[220px] flex-col items-center justify-center gap-2.5 rounded-[20px] p-7 text-center text-white"
                  style={{
                    background: `linear-gradient(145deg, ${BRAND_NAVY} 0%, #164A69 60%, #0F3B59 100%)`,
                  }}
                >
                  <span
                    className="text-[9px] uppercase tracking-[0.3em]"
                    style={{ color: BRAND_GOLD }}
                  >
                    {STOREFRONT_NAME}
                  </span>
                  <p className="max-w-[230px] text-base font-semibold leading-tight">
                    New pieces are on their way.
                  </p>
                  <p className="max-w-[250px] text-[11px] leading-5 text-white/70">
                    Our next curated edit will appear here as soon as it lands.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bottom highlight strip — navy + gold brand accents */}
          <div
            className="relative flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 px-5 py-2.5"
            style={{ backgroundColor: BRAND_NAVY }}
          >
            {HERO_HIGHLIGHTS.map((item, index) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-2.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-white/85"
              >
                {index > 0 && (
                  <span
                    className="h-1 w-1 rounded-circle"
                    style={{ backgroundColor: BRAND_GOLD }}
                    aria-hidden
                  />
                )}
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
