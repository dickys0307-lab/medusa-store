"use client"

import Image from "next/image"
import { useMemo, useState, type ReactNode } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import AddToCartButton from "@modules/products/components/product-preview/quick-add"
import {
  BRAND_GOLD,
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SAND,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"

export type CatalogProduct = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  hoverImage: string | null
  price: string | null
  originalPrice: string | null
  priceNumber: number | null
  onSale: boolean
  isNew: boolean
  inStock: boolean
  variantId: string | null
  collectionId: string | null
  collectionTitle: string | null
  categoryIds: string[]
  categoryNames: string[]
  createdAt: string | null
}

export type CatalogCollection = {
  id: string
  handle: string
  title: string
  productCount: number
}

export type CatalogCategory = {
  id: string
  name: string
}

type SortKey = "featured" | "newest" | "price_asc" | "price_desc" | "name_asc"

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest arrivals" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name_asc", label: "Name: A to Z" },
]

const SearchIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.4-3.4" />
  </svg>
)

const CloseIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

const ArrowIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const ChevronIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
)

const PlaceholderIcon = () => (
  <svg
    width="34"
    height="34"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="m4 17 5-5 4 4 3-3 4 4" />
  </svg>
)

function ProductCard({
  product,
  countryCode,
}: {
  product: CatalogProduct
  countryCode: string
}) {
  const badge = !product.inStock
    ? { label: "Sold out", background: BRAND_WARM_GRAY, color: BRAND_SLATE }
    : product.onSale
    ? { label: "Sale", background: BRAND_GOLD, color: BRAND_NAVY }
    : product.isNew
    ? { label: "New", background: BRAND_NAVY, color: "#FFFFFF" }
    : null

  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-[20px] border bg-white transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_28px_54px_-32px_rgba(15,59,89,0.55)]"
      style={{ borderColor: BRAND_WARM_GRAY }}
      data-testid="collection-product-card"
    >
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        aria-label={product.title}
        className="absolute inset-0 z-0"
      />

      <div className="pointer-events-none relative z-0 aspect-[4/5] overflow-hidden bg-[#F2F6FA]">
        {product.thumbnail ? (
          <Image
            src={product.thumbnail}
            alt={product.title}
            fill
            sizes="(max-width: 512px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[#94A3B8]">
            <PlaceholderIcon />
          </div>
        )}

        {product.hoverImage && product.hoverImage !== product.thumbnail && (
          <Image
            src={product.hoverImage}
            alt=""
            aria-hidden
            fill
            sizes="(max-width: 512px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover object-center opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
          />
        )}

        {badge && (
          <span
            className="absolute left-3 top-3 rounded-circle px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.16em] shadow-sm"
            style={{ backgroundColor: badge.background, color: badge.color }}
          >
            {badge.label}
          </span>
        )}

        <span
          className="absolute right-3 top-3 inline-flex h-8 w-8 translate-y-1 items-center justify-center rounded-circle bg-white/90 opacity-0 shadow-sm backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
          style={{ color: BRAND_NAVY }}
          aria-hidden
        >
          <ArrowIcon />
        </span>
      </div>

      <div className="pointer-events-none relative z-0 flex flex-1 flex-col gap-y-1.5 p-4">
        {product.collectionTitle && (
          <span
            className="text-[8px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: BRAND_GOLD }}
          >
            {product.collectionTitle}
          </span>
        )}

        <p
          className="line-clamp-2 min-h-[2.4em] text-[13px] font-semibold leading-snug"
          style={{ color: BRAND_NAVY }}
          title={product.title}
        >
          {product.title}
        </p>

        {product.categoryNames.length > 0 && (
          <span className="text-[10px]" style={{ color: BRAND_SLATE }}>
            {product.categoryNames.slice(0, 2).join(" · ")}
          </span>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="flex flex-col">
            {product.originalPrice && (
              <span className="text-[10px] line-through text-black/40">
                {product.originalPrice}
              </span>
            )}
            <span
              className="text-sm font-semibold"
              style={{ color: BRAND_NAVY }}
            >
              {product.price ?? "Price unavailable"}
            </span>
          </div>

          <span
            className="rounded-circle px-2 py-1 text-[8px] font-medium uppercase tracking-[0.14em]"
            style={{
              backgroundColor: product.inStock ? BRAND_SAND : BRAND_MIST,
              color: product.inStock ? "#5E4513" : BRAND_SLATE,
            }}
          >
            {product.inStock ? "In stock" : "Sold out"}
          </span>
        </div>
      </div>

      <div className="relative z-10 px-4 pb-4">
        <AddToCartButton
          variantId={product.inStock ? product.variantId : null}
          countryCode={countryCode}
        />
      </div>
    </article>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="relative flex min-w-0 flex-1 items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full appearance-none rounded-circle border bg-white pl-4 pr-10 text-[10px] font-semibold uppercase tracking-[0.14em] outline-none transition-colors focus:border-[#0F3B59] focus:ring-4 focus:ring-[#0F3B59]/10"
        style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
      >
        {children}
      </select>
      <span
        className="pointer-events-none absolute right-4"
        style={{ color: BRAND_NAVY }}
      >
        <ChevronIcon />
      </span>
    </label>
  )
}

export default function CollectionsCatalog({
  products,
  collections,
  categories,
  countryCode,
}: {
  products: CatalogProduct[]
  collections: CatalogCollection[]
  categories: CatalogCategory[]
  countryCode: string
}) {
  const [query, setQuery] = useState("")
  const [activeCollection, setActiveCollection] = useState("all")
  const [activeCategory, setActiveCategory] = useState("all")
  const [sort, setSort] = useState<SortKey>("featured")

  const hasActiveFilters =
    query.trim().length > 0 ||
    activeCollection !== "all" ||
    activeCategory !== "all" ||
    sort !== "featured"

  const filteredProducts = useMemo(() => {
    const search = query.trim().toLowerCase()

    const list = products.filter((product) => {
      if (
        activeCollection !== "all" &&
        product.collectionId !== activeCollection
      ) {
        return false
      }

      if (
        activeCategory !== "all" &&
        !product.categoryIds.includes(activeCategory)
      ) {
        return false
      }

      if (!search) {
        return true
      }

      const haystack = [
        product.title,
        product.collectionTitle ?? "",
        ...product.categoryNames,
      ]
        .join(" ")
        .toLowerCase()

      return haystack.includes(search)
    })

    switch (sort) {
      case "price_asc":
        return [...list].sort(
          (a, b) =>
            (a.priceNumber ?? Number.POSITIVE_INFINITY) -
            (b.priceNumber ?? Number.POSITIVE_INFINITY)
        )
      case "price_desc":
        return [...list].sort(
          (a, b) =>
            (b.priceNumber ?? Number.NEGATIVE_INFINITY) -
            (a.priceNumber ?? Number.NEGATIVE_INFINITY)
        )
      case "newest":
        return [...list].sort(
          (a, b) =>
            new Date(b.createdAt ?? 0).getTime() -
            new Date(a.createdAt ?? 0).getTime()
        )
      case "name_asc":
        return [...list].sort((a, b) => a.title.localeCompare(b.title))
      default:
        return list
    }
  }, [products, query, activeCollection, activeCategory, sort])

  const resetFilters = () => {
    setQuery("")
    setActiveCollection("all")
    setActiveCategory("all")
    setSort("featured")
  }

  return (
    <div className="w-full bg-white">
      <header className="content-container pb-5 pt-2 small:pb-6 small:pt-3">
        <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
          <div className="max-w-2xl">
            <span
              className="inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.3em]"
              style={{ color: BRAND_NAVY }}
            >
              <span
                className="h-px w-8"
                style={{ backgroundColor: BRAND_GOLD }}
              />
              Curated edits
            </span>
            <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-black small:text-4xl">
              Collections
            </h1>
            <p className="mt-1.5 max-w-lg text-sm leading-6" style={{ color: BRAND_SLATE }}>
              Explore every published piece in the catalogue. Search, filter by
              category, and sort by price in real time.
            </p>
          </div>

          <div className="relative w-full small:max-w-sm">
            <span
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
              style={{ color: BRAND_NAVY }}
            >
              <SearchIcon />
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products or collections"
              aria-label="Search products or collections"
              className="h-12 w-full rounded-circle border bg-white pl-11 pr-11 text-sm text-black outline-none transition-colors placeholder:text-black/35 focus:border-[#0F3B59] focus:ring-4 focus:ring-[#0F3B59]/10"
              style={{ borderColor: BRAND_WARM_GRAY }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-circle transition-colors hover:bg-[#0F3B59] hover:text-white"
                style={{ color: BRAND_NAVY }}
              >
                <CloseIcon />
              </button>
            )}
          </div>
        </div>
      </header>

      {collections.length > 0 && (
        <section className="content-container pb-5 small:pb-6">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-black">
              Shop by collection
            </h2>
            <span
              className="text-[10px] uppercase tracking-[0.18em]"
              style={{ color: BRAND_SLATE }}
            >
              {collections.length} collection
              {collections.length === 1 ? "" : "s"}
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
                        {collection.productCount} product
                        {collection.productCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-circle border transition-all duration-300 group-hover:border-[#0F3B59] group-hover:bg-[#0F3B59] group-hover:text-white"
                      style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
                      aria-hidden
                    >
                      <ArrowIcon />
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
          <div
            className="sticky top-16 z-20 -mx-6 mb-4 border-b bg-white/95 px-6 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-white/90"
            style={{ borderColor: BRAND_WARM_GRAY }}
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-lg font-semibold text-black">
                    All products
                  </h2>
                  <span
                    className="text-[10px] uppercase tracking-[0.16em]"
                    style={{ color: BRAND_SLATE }}
                  >
                    {filteredProducts.length} of {products.length}
                  </span>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-2 rounded-circle border px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.16em] transition-colors hover:bg-[#0F3B59] hover:text-white"
                    style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
                  >
                    <CloseIcon />
                    Reset filters
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-3 xsmall:flex-row">
                <FilterSelect
                  label="Filter by collection"
                  value={activeCollection}
                  onChange={setActiveCollection}
                >
                  <option value="all">All collections</option>
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.title}
                    </option>
                  ))}
                </FilterSelect>

                <FilterSelect
                  label="Filter by category"
                  value={activeCategory}
                  onChange={setActiveCategory}
                >
                  <option value="all">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </FilterSelect>

                <FilterSelect
                  label="Sort products"
                  value={sort}
                  onChange={(value) => setSort(value as SortKey)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </FilterSelect>
              </div>
            </div>
          </div>

          {filteredProducts.length > 0 ? (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 xsmall:grid-cols-3 small:grid-cols-4 medium:grid-cols-6">
              {filteredProducts.map((product) => (
                <li key={product.id}>
                  <ProductCard product={product} countryCode={countryCode} />
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="flex flex-col items-center gap-4 rounded-[26px] border px-6 py-16 text-center"
              style={{ borderColor: BRAND_WARM_GRAY }}
            >
              <span
                className="inline-flex h-12 w-12 items-center justify-center rounded-circle"
                style={{ backgroundColor: BRAND_MIST, color: BRAND_NAVY }}
              >
                <SearchIcon />
              </span>
              <p className="text-base font-semibold text-black">
                {products.length
                  ? "No products match your filters."
                  : "No products published yet."}
              </p>
              <p className="max-w-md text-sm" style={{ color: BRAND_SLATE }}>
                {products.length
                  ? "Try a different search term or clear the active filters."
                  : "Published products will appear here automatically once they are available in the store."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-circle px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: BRAND_NAVY }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
