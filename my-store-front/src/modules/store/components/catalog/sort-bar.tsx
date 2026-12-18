"use client"

import { BRAND_NAVY, BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"
import { CATALOG_SORT_OPTIONS, type CatalogSortKey } from "@lib/util/catalog"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

import { SlidersIcon } from "./icons"

/**
 * Shopee-style horizontal sort tabs plus the live result count and the mobile
 * "Filter" trigger that opens the filter drawer.
 */
export default function CatalogSortBar({
  sort,
  onChange,
  resultCount,
  totalCount,
  activeFilterCount,
  onOpenFilters,
}: {
  sort: CatalogSortKey
  onChange: (sort: CatalogSortKey) => void
  resultCount: number
  totalCount: number
  activeFilterCount: number
  onOpenFilters: () => void
}) {
  const t = useTranslations()
  const sortLabels: Record<CatalogSortKey, string> = {
    relevance: t.store.sortRelevance,
    newest: t.store.sortNewest,
    price_asc: t.store.sortPriceLow,
    price_desc: t.store.sortPriceHigh,
    name_asc: t.store.sortNameAsc,
    sale: t.store.sortSale,
  }
  const countLabel =
    resultCount === totalCount
      ? format(t.store.resultsCount, { count: resultCount })
      : format(t.store.showingProducts, {
          shown: resultCount,
          total: totalCount,
        })

  return (
    <div
      className="flex flex-col gap-3 rounded-[18px] border bg-white p-3"
      style={{ borderColor: BRAND_WARM_GRAY }}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenFilters}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-circle border px-4 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-[#0F3B59] hover:text-white small:hidden"
          style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
        >
          <SlidersIcon size={14} />
          {t.store.filters}
          {activeFilterCount > 0 && (
            <span
              className="inline-flex h-4 min-w-4 items-center justify-center rounded-circle px-1 text-[9px] font-bold text-white"
              style={{ backgroundColor: BRAND_NAVY }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATALOG_SORT_OPTIONS.map((option) => {
            const active = option.value === sort
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChange(option.value)}
                aria-pressed={active}
                className="shrink-0 whitespace-nowrap rounded-circle border px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors"
                style={
                  active
                    ? { backgroundColor: BRAND_NAVY, borderColor: BRAND_NAVY, color: "#FFFFFF" }
                    : { backgroundColor: "#FFFFFF", borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }
                }
              >
                {sortLabels[option.value]}
              </button>
            )
          })}
        </div>
      </div>

      <p className="text-[11px]" style={{ color: BRAND_SLATE }}>
        {countLabel}
      </p>
    </div>
  )
}
