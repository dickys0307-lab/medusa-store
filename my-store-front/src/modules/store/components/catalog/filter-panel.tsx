"use client"

import { useEffect, useState, type ReactNode } from "react"

import {
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SAND,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"
import {
  encodeOptionFacet,
  formatCatalogMoney,
  type CatalogCategory,
  type CatalogCollection,
  type CatalogOptionGroup,
  type CatalogQuery,
} from "@lib/util/catalog"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

import { CheckIcon } from "./icons"

function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section
      className="border-t pt-5 first:border-t-0 first:pt-0"
      style={{ borderColor: BRAND_WARM_GRAY }}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3
          className="text-[10px] font-semibold uppercase tracking-[0.18em]"
          style={{ color: BRAND_NAVY }}
        >
          {title}
        </h3>
        {hint && (
          <span className="text-[10px]" style={{ color: BRAND_SLATE }}>
            {hint}
          </span>
        )}
      </div>
      {children}
    </section>
  )
}

function OptionRow({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean
  label: string
  count?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12px] transition-colors"
      style={{
        backgroundColor: active ? BRAND_NAVY : "transparent",
        color: active ? "#FFFFFF" : BRAND_NAVY,
      }}
    >
      <span className="flex items-center gap-2 truncate">
        <span
          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border"
          style={{
            borderColor: active ? "#FFFFFF" : BRAND_WARM_GRAY,
            backgroundColor: active ? "#FFFFFF" : "transparent",
            color: BRAND_NAVY,
          }}
          aria-hidden
        >
          {active && <CheckIcon size={10} />}
        </span>
        <span className="truncate">{label}</span>
      </span>
      {typeof count === "number" && (
        <span
          className="shrink-0 text-[10px]"
          style={{ color: active ? "rgba(255,255,255,0.75)" : BRAND_SLATE }}
        >
          {count}
        </span>
      )}
    </button>
  )
}

function PriceFilter({
  query,
  bounds,
  currencyHint,
  onApply,
}: {
  query: CatalogQuery
  bounds: { min: number; max: number }
  currencyHint: string
  onApply: (min: number | null, max: number | null) => void
}) {
  const t = useTranslations()
  const [min, setMin] = useState(query.minPrice != null ? String(query.minPrice) : "")
  const [max, setMax] = useState(query.maxPrice != null ? String(query.maxPrice) : "")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setMin(query.minPrice != null ? String(query.minPrice) : "")
    setMax(query.maxPrice != null ? String(query.maxPrice) : "")
  }, [query.minPrice, query.maxPrice])

  const apply = () => {
    const minValue = min.trim() === "" ? null : Number(min)
    const maxValue = max.trim() === "" ? null : Number(max)

    if (minValue != null && (!Number.isFinite(minValue) || minValue < 0)) {
      setError(t.store.priceMinInvalid)
      return
    }
    if (maxValue != null && (!Number.isFinite(maxValue) || maxValue < 0)) {
      setError(t.store.priceMaxInvalid)
      return
    }
    if (minValue != null && maxValue != null && minValue > maxValue) {
      setError(t.store.priceRangeInvalid)
      return
    }

    setError(null)
    onApply(minValue, maxValue)
  }

  const inputClass =
    "h-10 w-full rounded-[10px] border bg-white px-3 text-[12px] text-black outline-none transition-colors placeholder:text-black/30 focus:border-[#0F3B59] focus:ring-2 focus:ring-[#0F3B59]/10"

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={min}
          onChange={(event) => setMin(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && apply()}
          placeholder={t.store.minShort}
          aria-label={t.store.priceMin}
          className={inputClass}
          style={{ borderColor: BRAND_WARM_GRAY }}
        />
        <span style={{ color: BRAND_SLATE }}>—</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={max}
          onChange={(event) => setMax(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && apply()}
          placeholder={t.store.maxShort}
          aria-label={t.store.priceMax}
          className={inputClass}
          style={{ borderColor: BRAND_WARM_GRAY }}
        />
      </div>

      {error ? (
        <p className="text-[10px] font-medium" style={{ color: "#B42318" }}>
          {error}
        </p>
      ) : (
        bounds.max > 0 && (
          <p className="text-[10px]" style={{ color: BRAND_SLATE }}>
            {format(t.store.priceRange, {
              min: formatCatalogMoney(bounds.min, currencyHint),
              max: formatCatalogMoney(bounds.max, currencyHint),
            })}
          </p>
        )
      )}

      <button
        type="button"
        onClick={apply}
        className="h-10 w-full rounded-circle text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90"
        style={{ backgroundColor: BRAND_NAVY }}
      >
        {t.store.applyPrice}
      </button>
    </div>
  )
}

export default function CatalogFilterPanel({
  query,
  categories,
  collections,
  optionGroups,
  priceBounds,
  currencyHint,
  hideCategory,
  hideCollection,
  onPatch,
  onToggleOption,
  onReset,
}: {
  query: CatalogQuery
  categories: CatalogCategory[]
  collections: CatalogCollection[]
  optionGroups: CatalogOptionGroup[]
  priceBounds: { min: number; max: number }
  currencyHint: string
  hideCategory?: boolean
  hideCollection?: boolean
  onPatch: (patch: Partial<CatalogQuery>) => void
  onToggleOption: (title: string, value: string) => void
  onReset: () => void
}) {
  const t = useTranslations()
  const showCollections = !hideCollection && collections.length > 0
  const showCategories = !hideCategory && categories.length > 0

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2
          className="text-[12px] font-semibold uppercase tracking-[0.2em]"
          style={{ color: BRAND_NAVY }}
        >
          {t.store.filters}
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="text-[10px] font-semibold uppercase tracking-[0.14em] underline decoration-dotted underline-offset-4 transition-colors hover:text-[#0F3B59]"
          style={{ color: BRAND_SLATE }}
        >
          {t.store.reset}
        </button>
      </div>

      <Section title={t.store.availability}>
        <button
          type="button"
          onClick={() => onPatch({ inStockOnly: !query.inStockOnly })}
          className="flex w-full items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-[12px] font-medium transition-colors"
          style={{
            borderColor: query.inStockOnly ? BRAND_NAVY : BRAND_WARM_GRAY,
            backgroundColor: query.inStockOnly ? BRAND_MIST : "#FFFFFF",
            color: BRAND_NAVY,
          }}
        >
          <span className="flex items-center gap-2">
            <span
              className="inline-flex h-4 w-4 items-center justify-center rounded-circle border"
              style={{
                borderColor: query.inStockOnly ? BRAND_NAVY : BRAND_WARM_GRAY,
                backgroundColor: query.inStockOnly ? BRAND_NAVY : "transparent",
                color: "#FFFFFF",
              }}
              aria-hidden
            >
              {query.inStockOnly && <CheckIcon size={10} />}
            </span>
            {t.common.inStock}
          </span>
          <span
            className="rounded-circle px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]"
            style={{ backgroundColor: BRAND_SAND, color: "#5E4513" }}
          >
            {t.common.inStock}
          </span>
        </button>
      </Section>

      <Section title={t.store.price} hint={currencyHint.toUpperCase()}>
        <PriceFilter
          query={query}
          bounds={priceBounds}
          currencyHint={currencyHint}
          onApply={(min, max) => onPatch({ minPrice: min, maxPrice: max })}
        />
      </Section>

      {optionGroups.length > 0 && (
        <Section title={t.store.variants}>
          <div className="space-y-4">
            {optionGroups.map((group) => {
              const selected = query.options.filter((facet) =>
                facet.startsWith(`${group.title}~`)
              )
              return (
                <div key={group.title}>
                  <p
                    className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em]"
                    style={{ color: BRAND_SLATE }}
                  >
                    {group.title}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {group.values.map((value) => {
                      const facet = encodeOptionFacet(group.title, value)
                      const active = selected.includes(facet)
                      return (
                        <button
                          key={facet}
                          type="button"
                          onClick={() => onToggleOption(group.title, value)}
                          aria-pressed={active}
                          className="rounded-circle border px-3 py-1.5 text-[11px] font-medium transition-colors"
                          style={{
                            borderColor: active ? BRAND_NAVY : BRAND_WARM_GRAY,
                            backgroundColor: active ? BRAND_NAVY : "#FFFFFF",
                            color: active ? "#FFFFFF" : BRAND_NAVY,
                          }}
                        >
                          {value}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </Section>
      )}

      {showCategories && (
        <Section title={t.store.categories} hint={`${categories.length}`}>
          <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
            <OptionRow
              active={!query.categoryId}
              label={t.store.allCategories}
              onClick={() => onPatch({ categoryId: null })}
            />
            {categories.map((category) => (
              <OptionRow
                key={category.id}
                active={query.categoryId === category.id}
                label={category.name}
                onClick={() => onPatch({ categoryId: category.id })}
              />
            ))}
          </div>
        </Section>
      )}

      {showCollections && (
        <Section title={t.store.collections}>
          <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
            <OptionRow
              active={!query.collectionId}
              label={t.store.allCollections}
              onClick={() => onPatch({ collectionId: null })}
            />
            {collections.map((collection) => (
              <OptionRow
                key={collection.id}
                active={query.collectionId === collection.id}
                label={collection.title}
                count={collection.productCount}
                onClick={() => onPatch({ collectionId: collection.id })}
              />
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
