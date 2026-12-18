import { Metadata } from "next"
import { Suspense } from "react"
import { HttpTypes } from "@medusajs/types"

import Hero from "@modules/home/components/hero"
import FlashSaleSection from "@modules/home/components/flash-sale"
import BrowseCategories from "@modules/home/components/browse-categories"
import CollectionHighlights from "@modules/home/components/collection-highlights"
import ServiceTrustStrip from "@modules/home/components/service-trust"
import ProductPreview from "@modules/products/components/product-preview"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  STOREFRONT_DESCRIPTION,
  STOREFRONT_NAME,
  STOREFRONT_TAGLINE,
} from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"

export const metadata: Metadata = {
  title: `${STOREFRONT_NAME} — ${STOREFRONT_TAGLINE}`,
  description: STOREFRONT_DESCRIPTION,
}

/**
 * Skeleton shown while the hero banner streams in its live catalogue data.
 * Keeps the above-the-fold layout stable instead of shifting on load.
 */
function HeroSkeleton() {
  return (
    <section className="w-full bg-white" aria-hidden>
      <div className="content-container pt-4 small:pt-6">
        <div
          className="overflow-hidden rounded-[26px] border bg-white shadow-[0_40px_90px_-55px_rgba(15,59,89,0.6)] small:rounded-[32px]"
          style={{ borderColor: BRAND_WARM_GRAY }}
        >
          <div className="grid gap-7 p-6 small:grid-cols-[1.05fr_0.95fr] small:gap-9 small:p-8 large:p-9">
            <div className="flex flex-col gap-y-4">
              <div className="h-8 w-52 animate-pulse rounded-circle bg-gray-100" />
              <div className="h-12 w-full animate-pulse rounded-lg bg-gray-100" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-gray-100" />
              <div className="mt-3 flex gap-3">
                <div className="h-11 w-36 animate-pulse rounded-circle bg-gray-100" />
                <div className="h-11 w-44 animate-pulse rounded-circle bg-gray-100" />
              </div>
            </div>
            <div className="flex flex-col gap-y-4">
              <div className="grid grid-cols-2 gap-3.5">
                <div className="aspect-square animate-pulse rounded-[16px] bg-gray-100" />
                <div className="aspect-square animate-pulse rounded-[16px] bg-gray-100" />
              </div>
              <div className="flex items-center justify-between">
                <div className="h-8 w-8 animate-pulse rounded-circle bg-gray-100" />
                <div className="h-2 w-16 animate-pulse rounded-circle bg-gray-100" />
                <div className="h-8 w-8 animate-pulse rounded-circle bg-gray-100" />
              </div>
            </div>
          </div>
          <div className="h-10 animate-pulse bg-gray-100" />
        </div>
      </div>
    </section>
  )
}

/**
 * Skeleton shown while the product catalog streams in. Keeps layout stable so
 * navigation never feels like an empty, frozen page.
 */
function CatalogSkeleton() {
  return (
    <section className="content-container py-14 small:py-20">
      <div className="mb-10 flex flex-col gap-5 small:flex-row small:items-end small:justify-between">
        <div className="flex max-w-xl flex-col gap-y-3">
          <span
            className="h-px w-8"
            style={{ backgroundColor: BRAND_GOLD }}
            aria-hidden
          />
          <div className="h-9 w-64 animate-pulse rounded bg-gray-100" />
          <div className="h-4 w-80 animate-pulse rounded bg-gray-100" />
        </div>
        <div className="h-10 w-40 animate-pulse rounded-circle bg-gray-100" />
      </div>
      <SkeletonProductGrid numberOfProducts={12} />
    </section>
  )
}

/**
 * Skeleton for the category tiles row.
 */
function CategoriesSkeleton() {
  return (
    <section className="w-full bg-white" aria-hidden>
      <div className="content-container py-14 small:py-20">
        <div className="mb-10 flex flex-col gap-5 small:flex-row small:items-end small:justify-between">
          <div className="flex max-w-xl flex-col gap-y-3">
            <span
              className="h-px w-8 animate-pulse"
              style={{ backgroundColor: BRAND_GOLD }}
            />
            <div className="h-9 w-64 animate-pulse rounded bg-gray-100" />
            <div className="h-4 w-80 animate-pulse rounded bg-gray-100" />
          </div>
          <div className="h-10 w-40 animate-pulse rounded-circle bg-gray-100" />
        </div>
        <ul className="grid grid-cols-2 gap-4 xsmall:grid-cols-3 medium:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <li
              key={index}
              className="h-[172px] animate-pulse rounded-[22px] bg-gray-100"
            />
          ))}
        </ul>
      </div>
    </section>
  )
}

/**
 * Skeleton for the Flash Sale band under the hero. Reserves the section's
 * space so the page does not jump when the live deals stream in.
 */
function FlashSaleSkeleton() {
  return (
    <section className="w-full bg-white" aria-hidden>
      <div className="content-container py-12 small:py-16">
        <div
          className="overflow-hidden rounded-[26px] border"
          style={{ borderColor: BRAND_WARM_GRAY }}
        >
          <div
            className="flex items-center justify-between px-6 py-5 small:px-8"
            style={{ backgroundColor: BRAND_NAVY }}
          >
            <div className="h-9 w-40 animate-pulse rounded-circle bg-white/20" />
            <div className="h-10 w-52 animate-pulse rounded-circle bg-white/20" />
          </div>
          <div className="grid grid-cols-2 gap-4 p-5 xsmall:grid-cols-3 small:grid-cols-4 small:p-6 medium:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="aspect-[4/5] animate-pulse rounded-[20px] bg-gray-100"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * Streamed catalog section. All backend calls are individually guarded so a
 * slow or unreachable Medusa backend can never blank out the home page.
 */
async function HomeCatalog({ countryCode }: { countryCode: string }) {
  const { t } = await getServerTranslations()

  let region: HttpTypes.StoreRegion | null = null
  let products: HttpTypes.StoreProduct[] = []

  try {
    region = (await getRegion(countryCode)) ?? null
  } catch {
    region = null
  }

  if (!region) {
    return null
  }

  try {
    const { response } = await listProducts({
      countryCode,
      queryParams: {
        limit: 12,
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

  return (
    <section className="relative w-full bg-white">
      <div className="content-container py-14 small:py-20">
        <div className="mb-10 flex flex-col gap-5 small:flex-row small:items-end small:justify-between">
          <div className="max-w-xl">
            <span
              className="inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.28em]"
              style={{ color: BRAND_NAVY }}
            >
              <span
                className="h-px w-8"
                style={{ backgroundColor: BRAND_GOLD }}
              />
              {t.home.curatedForYou}
            </span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-black small:text-4xl">
              {t.home.topPicks}
            </h2>
            <p
              className="mt-3 text-sm leading-6"
              style={{ color: BRAND_SLATE }}
            >
              {t.home.topPicksCopy}
            </p>
          </div>

          <LocalizedClientLink
            href="/store"
            className="group inline-flex w-fit items-center gap-2 rounded-circle border bg-white px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F3B59] hover:text-white"
            style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
          >
            {t.home.viewAllProducts}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </LocalizedClientLink>
        </div>

        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 xsmall:grid-cols-3 small:grid-cols-4 medium:grid-cols-6">
          {products.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} isFeatured />
            </li>
          ))}
        </ul>

        <div
          className="mt-12 flex flex-col items-start justify-between gap-5 overflow-hidden rounded-[26px] border bg-white px-6 py-7 small:flex-row small:items-center small:px-8 small:py-8"
          style={{
            borderColor: BRAND_WARM_GRAY,
          }}
        >
          <div>
            <span
              className="text-[10px] uppercase tracking-[0.24em]"
              style={{ color: BRAND_NAVY }}
            >
              {t.home.fullCatalogue}
            </span>
            <p className="mt-2 text-lg font-semibold text-black">
              {t.home.moreToExplore}
            </p>
            <p className="mt-1 text-sm" style={{ color: BRAND_SLATE }}>
              {t.home.moreToExploreCopy}
            </p>
          </div>
          <LocalizedClientLink
            href="/store"
            className="group inline-flex shrink-0 items-center gap-2 rounded-circle px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-20px_rgba(15,59,89,0.8)]"
            style={{ backgroundColor: BRAND_NAVY }}
          >
            {t.home.exploreStore}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  return (
    <>
      {/* 1 — Hero banner (live catalogue data, no dummy metrics) */}
      <Suspense fallback={<HeroSkeleton />}>
        <Hero countryCode={countryCode} />
      </Suspense>

      {/* 2 — Flash Sale band (auto-hidden when no active deals) */}
      <Suspense fallback={<FlashSaleSkeleton />}>
        <FlashSaleSection countryCode={countryCode} />
      </Suspense>

      {/* 3 — Category strip */}
      <Suspense fallback={<CategoriesSkeleton />}>
        <BrowseCategories />
      </Suspense>

      {/* 4 — Top picks for you (featured products) */}
      <Suspense fallback={<CatalogSkeleton />}>
        <HomeCatalog countryCode={countryCode} />
      </Suspense>

      {/* 5 — Collection highlight cards */}
      <Suspense fallback={null}>
        <CollectionHighlights />
      </Suspense>

      {/* 6 — Service & trust strip, directly above the footer */}
      <ServiceTrustStrip />
    </>
  )
}
