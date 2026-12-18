"use client"

import { BRAND_MIST, BRAND_NAVY, BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"
import type { CatalogProduct } from "@lib/util/catalog"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

import ProductCard from "./product-card"
import { SearchIcon } from "./icons"

export default function CatalogProductResults({
  products,
  filteredCount,
  catalogCount,
  hasMore,
  pending,
  hasActiveFilters,
  countryCode,
  onLoadMore,
  onReset,
}: {
  products: CatalogProduct[]
  filteredCount: number
  catalogCount: number
  hasMore: boolean
  pending: boolean
  hasActiveFilters: boolean
  countryCode: string
  onLoadMore: () => void
  onReset: () => void
}) {
  const t = useTranslations()
  if (products.length === 0) {
    return (
      <div
        className="flex flex-col items-center gap-4 rounded-[26px] border px-6 py-16 text-center"
        style={{ borderColor: BRAND_WARM_GRAY }}
      >
        <span
          className="inline-flex h-12 w-12 items-center justify-center rounded-circle"
          style={{ backgroundColor: BRAND_MIST, color: BRAND_NAVY }}
        >
          <SearchIcon size={20} />
        </span>
        <p className="text-base font-semibold text-black">
          {catalogCount === 0 ? t.store.noPublished : t.store.noResults}
        </p>
        <p className="max-w-md text-sm" style={{ color: BRAND_SLATE }}>
          {catalogCount === 0 ? t.store.noPublishedHint : t.store.noMatchHint}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="rounded-circle px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: BRAND_NAVY }}
          >
            {t.store.resetFilters}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <ul
        className={[
          "grid grid-cols-2 gap-x-3 gap-y-6 xsmall:grid-cols-3 medium:grid-cols-4 xlarge:grid-cols-5",
          "transition-opacity duration-200",
          pending ? "opacity-60" : "opacity-100",
        ].join(" ")}
        data-testid="products-list"
      >
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} countryCode={countryCode} />
          </li>
        ))}
      </ul>

      <div className="flex flex-col items-center gap-3">
        <p className="text-[11px]" style={{ color: BRAND_SLATE }}>
          {format(t.store.showingProducts, {
            shown: products.length,
            total: filteredCount,
          })}
        </p>

        {hasMore && (
          <button
            type="button"
            onClick={onLoadMore}
            className="inline-flex h-11 items-center justify-center rounded-circle border px-8 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors hover:bg-[#0F3B59] hover:text-white"
            style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
          >
            {t.store.loadMore}
          </button>
        )}
      </div>
    </div>
  )
}
