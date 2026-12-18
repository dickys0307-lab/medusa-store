"use client"

import { useCallback, useMemo, useState } from "react"

import {
  BRAND_GOLD,
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"
import { useCatalogQuery } from "@lib/hooks/use-catalog-query"
import {
  buildCatalogChips,
  CATALOG_PAGE_SIZE,
  encodeOptionFacet,
  extractCatalogOptionGroups,
  filterCatalogProducts,
  getCatalogPriceBounds,
  sortCatalogProducts,
  toCatalogCriteria,
  type CatalogCategory,
  type CatalogChip,
  type CatalogCollection,
  type CatalogProduct,
  type CatalogQuery,
} from "@lib/util/catalog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

import CatalogActiveChips from "./active-chips"
import CatalogFilterPanel from "./filter-panel"
import CatalogProductResults from "./product-results"
import CatalogSearchBar from "./search-bar"
import CatalogSortBar from "./sort-bar"
import { ArrowRightIcon, CloseIcon } from "./icons"

type CatalogScopeProp = {
  categoryId?: string | null
  collectionId?: string | null
}

/**
 * Shared, Shopee-style catalog browser used by the store, collections,
 * category and search pages. Every refinement (keyword, category, collection,
 * price range, variant options, availability, sort) is applied instantly on
 * the client and mirrored in the URL query string.
 */
export default function CatalogBrowser({
  products,
  collections,
  categories,
  countryCode,
  scope,
  eyebrow,
  heading,
  description,
  showCollections = false,
  searchPlaceholder,
}: {
  products: CatalogProduct[]
  collections: CatalogCollection[]
  categories: CatalogCategory[]
  countryCode: string
  scope?: CatalogScopeProp
  eyebrow?: string
  heading?: string
  description?: string
  showCollections?: boolean
  searchPlaceholder?: string
}) {
  const t = useTranslations()
  const { query, setQuery, resetQuery, isPending } = useCatalogQuery()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const scopeCategoryId = scope?.categoryId ?? null
  const scopeCollectionId = scope?.collectionId ?? null

  const criteria = useMemo(
    () => toCatalogCriteria(query, { categoryId: scopeCategoryId, collectionId: scopeCollectionId }),
    [query, scopeCategoryId, scopeCollectionId]
  )

  const filtered = useMemo(
    () =>
      sortCatalogProducts(
        filterCatalogProducts(products, criteria),
        query.sort,
        query.q
      ),
    [products, criteria, query.sort, query.q]
  )

  const visibleCount = query.page * CATALOG_PAGE_SIZE
  const visible = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  )
  const hasMore = filtered.length > visibleCount

  const optionGroups = useMemo(
    () => extractCatalogOptionGroups(products),
    [products]
  )
  const priceBounds = useMemo(() => getCatalogPriceBounds(products), [products])

  const chips = useMemo(
    () => buildCatalogChips(query, products, collections, categories),
    [query, products, collections, categories]
  )

  const activeFilterCount = chips.filter((chip) => chip.kind !== "q").length

  const patch = useCallback(
    (next: Partial<CatalogQuery>) => setQuery(next),
    [setQuery]
  )

  const handleSearch = useCallback(
    (value: string) => setQuery({ q: value }),
    [setQuery]
  )

  const handleToggleOption = useCallback(
    (title: string, value: string) => {
      const facet = encodeOptionFacet(title, value)
      const exists = query.options.includes(facet)
      const options = exists
        ? query.options.filter((entry) => entry !== facet)
        : [...query.options, facet]
      setQuery({ options })
    },
    [query.options, setQuery]
  )

  const handleRemoveChip = useCallback(
    (chip: CatalogChip) => {
      switch (chip.kind) {
        case "q":
          setQuery({ q: "" })
          break
        case "cat":
          setQuery({ categoryId: null })
          break
        case "col":
          setQuery({ collectionId: null })
          break
        case "price":
          setQuery({ minPrice: null, maxPrice: null })
          break
        case "stock":
          setQuery({ inStockOnly: false })
          break
        case "opt":
          if (chip.facet) {
            setQuery({
              options: query.options.filter((entry) => entry !== chip.facet),
            })
          }
          break
      }
    },
    [query.options, setQuery]
  )

  const handleLoadMore = useCallback(
    () => setQuery({ page: query.page + 1 }, { resetPage: false }),
    [query.page, setQuery]
  )

  const filterPanel = (
    <CatalogFilterPanel
      query={query}
      categories={categories}
      collections={collections}
      optionGroups={optionGroups}
      priceBounds={priceBounds}
      currencyHint="idr"
      hideCategory={Boolean(scopeCategoryId)}
      hideCollection={Boolean(scopeCollectionId)}
      onPatch={patch}
      onToggleOption={handleToggleOption}
      onReset={resetQuery}
    />
  )

  return (
    <div className="w-full bg-white">
      {(eyebrow || heading || description) && (
        <header className="content-container pb-5 pt-2 small:pb-6 small:pt-3">
          <div className="max-w-2xl">
            {eyebrow && (
              <span
                className="inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.3em]"
                style={{ color: BRAND_NAVY }}
              >
                <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
                {eyebrow}
              </span>
            )}
            {heading && (
              <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-black small:text-4xl">
                {heading}
              </h1>
            )}
            {description && (
              <p className="mt-1.5 max-w-lg text-sm leading-6" style={{ color: BRAND_SLATE }}>
                {description}
              </p>
            )}
          </div>
        </header>
      )}

      {showCollections && collections.length > 0 && (
        <section className="content-container pb-5 small:pb-6">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-black">
              {t.store.shopByCollection}
            </h2>
            <span
              className="text-[10px] uppercase tracking-[0.18em]"
              style={{ color: BRAND_SLATE }}
            >
              {format(t.store.collectionCount, { count: collections.length })}
            </span>
          </div>

          <ul className="grid grid-cols-1 gap-4 xsmall:grid-cols-2 medium:grid-cols-3">
            {collections.map((collection) => (
              <li key={collection.id}>
                <LocalizedClientLink
                  href={`/collections/${collection.handle}`}
                  className="group relative flex min-h-[124px] flex-col justify-between overflow-hidden rounded-[20px] border bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_44px_-28px_rgba(15,59,89,0.45)]"
                  style={{ borderColor: `${BRAND_NAVY}14` }}
                >
                  <span
                    className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-circle transition-transform duration-500 group-hover:scale-110"
                    style={{ backgroundColor: BRAND_MIST }}
                    aria-hidden
                  />
                  <span
                    className="relative h-1 w-10 rounded-circle"
                    style={{ backgroundColor: BRAND_GOLD }}
                  />

                  <div className="relative mt-4 flex items-end justify-between gap-4">
                    <div>
                      <span className="block text-base font-semibold text-black transition-colors group-hover:text-[#0F3B59]">
                        {collection.title}
                      </span>
                      <span
                        className="mt-1 block text-[10px] uppercase tracking-[0.16em]"
                        style={{ color: BRAND_SLATE }}
                      >
                        {format(t.store.resultsCount, {
                          count: collection.productCount,
                        })}
                      </span>
                    </div>
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-circle border transition-all duration-300 group-hover:border-[#0F3B59] group-hover:bg-[#0F3B59] group-hover:text-white"
                      style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
                      aria-hidden
                    >
                      <ArrowRightIcon />
                    </span>
                  </div>
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="border-t" style={{ borderColor: BRAND_WARM_GRAY }}>
        <div className="content-container py-4 small:py-6">
          <div className="flex flex-col gap-3">
            <CatalogSearchBar
              value={query.q}
              onSearch={handleSearch}
              pending={isPending}
              placeholder={searchPlaceholder}
            />
            <CatalogSortBar
              sort={query.sort}
              onChange={(sort) => patch({ sort })}
              resultCount={filtered.length}
              totalCount={products.length}
              activeFilterCount={activeFilterCount}
              onOpenFilters={() => setDrawerOpen(true)}
            />
            <CatalogActiveChips
              chips={chips}
              onRemove={handleRemoveChip}
              onReset={resetQuery}
            />
          </div>

          <div className="mt-5 flex flex-col gap-6 small:flex-row small:items-start">
            <aside className="hidden small:block small:w-[264px] small:shrink-0">
              <div
                className="sticky top-24 rounded-[18px] border bg-white p-4"
                style={{ borderColor: BRAND_WARM_GRAY }}
              >
                {filterPanel}
              </div>
            </aside>

            <div className="min-w-0 flex-1">
              <CatalogProductResults
                products={visible}
                filteredCount={filtered.length}
                catalogCount={products.length}
                hasMore={hasMore}
                pending={isPending}
                hasActiveFilters={chips.length > 0}
                countryCode={countryCode}
                onLoadMore={handleLoadMore}
                onReset={resetQuery}
              />
            </div>
          </div>
        </div>
      </section>

      {drawerOpen && (
        <div className="fixed inset-0 z-[60] small:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={t.store.closeFilter}
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl">
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: BRAND_WARM_GRAY }}
            >
              <span
                className="text-[12px] font-semibold uppercase tracking-[0.2em]"
                style={{ color: BRAND_NAVY }}
              >
                {t.store.filters}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-8 w-8 items-center justify-center rounded-circle border transition-colors hover:bg-[#0F3B59] hover:text-white"
                style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">{filterPanel}</div>

            <div className="border-t p-4" style={{ borderColor: BRAND_WARM_GRAY }}>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="h-11 w-full rounded-circle text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: BRAND_NAVY }}
              >
                {format(t.store.viewCount, { count: filtered.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
