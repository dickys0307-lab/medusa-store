import { HttpTypes } from "@medusajs/types"

/**
 * Shared catalog engine utilities for the storefront search / filter experience.
 *
 * The storefront already downloads the region-scoped catalogue once per browse
 * page, so every refinement (keyword, category, collection, price range, variant
 * options, availability, sorting) is applied **client-side** for instant,
 * Shopee-like feedback with zero extra round trips. All state is mirrored in the
 * URL query string so filters survive refresh, back/forward and link sharing.
 */

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type CatalogProduct = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  hoverImage: string | null
  priceLabel: string | null
  originalPriceLabel: string | null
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
  /** Option values keyed by option title, e.g. { Size: ["S","M"], Color:["Navy"] }. */
  optionGroups: Record<string, string[]>
  /** Lower-cased haystack used for keyword matching. */
  searchText: string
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

export type CatalogOptionGroup = {
  title: string
  values: string[]
}

export type CatalogSortKey =
  | "relevance"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "name_asc"
  | "sale"

export const CATALOG_SORT_OPTIONS: {
  value: CatalogSortKey
  /** Full label used by dropdown / list controls. */
  label: string
  /** Compact label used by the Shopee-style horizontal sort tabs. */
  shortLabel: string
}[] = [
  { value: "relevance", label: "Relevansi", shortLabel: "Relevansi" },
  { value: "newest", label: "Terbaru", shortLabel: "Terbaru" },
  {
    value: "price_asc",
    label: "Harga: Terendah ke Tertinggi",
    shortLabel: "Harga Terendah",
  },
  {
    value: "price_desc",
    label: "Harga: Tertinggi ke Terendah",
    shortLabel: "Harga Tertinggi",
  },
  { value: "name_asc", label: "Nama: A–Z", shortLabel: "Nama A–Z" },
  { value: "sale", label: "Diskon / Promo", shortLabel: "Diskon" },
]

const SORT_KEYS = CATALOG_SORT_OPTIONS.map((option) => option.value)

/** Number of products revealed per "page" (grid step for Load more). */
export const CATALOG_PAGE_SIZE = 24

/* -------------------------------------------------------------------------- */
/* Fields requested from the Medusa store API                                 */
/* -------------------------------------------------------------------------- */

/**
 * Fields needed to price, filter and facet a product card. `*variants.options`
 * plus `*variants.options.option` expose the option title/value pairs used by
 * the Size / Color filters.
 */
export const CATALOG_PRODUCT_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*variants.options,*variants.options.option,*images,*collection,*categories,+tags,+metadata"

/* -------------------------------------------------------------------------- */
/* Query <-> URL                                                              */
/* -------------------------------------------------------------------------- */

export type CatalogQuery = {
  q: string
  categoryId: string | null
  collectionId: string | null
  minPrice: number | null
  maxPrice: number | null
  inStockOnly: boolean
  /** Selected option facets encoded as "Title~Value". */
  options: string[]
  sort: CatalogSortKey
  /** 1-based grid page (drives Load more). */
  page: number
}

export const EMPTY_CATALOG_QUERY: CatalogQuery = {
  q: "",
  categoryId: null,
  collectionId: null,
  minPrice: null,
  maxPrice: null,
  inStockOnly: false,
  options: [],
  sort: "relevance",
  page: 1,
}

type SearchParamsLike = {
  get(key: string): string | null
  getAll?(key: string): string[]
}

const parseMoney = (value: string | null): number | null => {
  if (value == null || value.trim() === "") {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

export const parseCatalogQuery = (sp: SearchParamsLike): CatalogQuery => {
  const q = (sp.get("q") ?? "").trim()
  const categoryId = sp.get("cat")
  const collectionId = sp.get("col")
  const minPrice = parseMoney(sp.get("min"))
  const maxPrice = parseMoney(sp.get("max"))
  const inStockOnly = sp.get("stock") === "1"
  const options = sp.getAll ? sp.getAll("opt") : []
  const rawSort = sp.get("sort")
  const sort = SORT_KEYS.includes(rawSort as CatalogSortKey)
    ? (rawSort as CatalogSortKey)
    : "relevance"
  const rawPage = Number(sp.get("page"))
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1

  return {
    q,
    categoryId: categoryId || null,
    collectionId: collectionId || null,
    minPrice,
    maxPrice,
    inStockOnly,
    options,
    sort,
    page,
  }
}

export const serializeCatalogQuery = (query: CatalogQuery): string => {
  const params = new URLSearchParams()

  if (query.q) params.set("q", query.q)
  if (query.categoryId) params.set("cat", query.categoryId)
  if (query.collectionId) params.set("col", query.collectionId)
  if (query.minPrice != null) params.set("min", String(query.minPrice))
  if (query.maxPrice != null) params.set("max", String(query.maxPrice))
  if (query.inStockOnly) params.set("stock", "1")
  query.options.forEach((option) => params.append("opt", option))
  if (query.sort !== "relevance") params.set("sort", query.sort)
  if (query.page > 1) params.set("page", String(query.page))

  return params.toString()
}

export const encodeOptionFacet = (title: string, value: string): string =>
  `${title}~${value}`

export const decodeOptionFacet = (
  facet: string
): { title: string; value: string } | null => {
  const index = facet.indexOf("~")
  if (index <= 0) {
    return null
  }
  return { title: facet.slice(0, index), value: facet.slice(index + 1) }
}

/* -------------------------------------------------------------------------- */
/* Product normalisation                                                      */
/* -------------------------------------------------------------------------- */

export const formatCatalogMoney = (
  amount: number,
  currencyCode = "idr"
): string => {
  const code = (currencyCode || "idr").toLowerCase()
  const isIdr = code === "idr"

  try {
    return new Intl.NumberFormat(isIdr ? "id-ID" : "en-US", {
      style: "currency",
      currency: code.toUpperCase(),
      minimumFractionDigits: isIdr ? 0 : undefined,
      maximumFractionDigits: isIdr ? 0 : 2,
    }).format(amount)
  } catch {
    return `${code.toUpperCase()} ${Math.round(amount)}`
  }
}

const variantInStock = (variant: any): boolean =>
  !variant?.manage_inventory ||
  variant?.inventory_quantity == null ||
  variant.inventory_quantity > 0

/** Picks the cheapest priced variant that is still purchasable. */
const pickAddableVariant = (variants: any[]): any | undefined => {
  const priced = variants.filter((variant) => variant?.calculated_price)

  const cheapestInStock = priced
    .filter(variantInStock)
    .sort(
      (a, b) =>
        a.calculated_price.calculated_amount -
        b.calculated_price.calculated_amount
    )[0]

  if (cheapestInStock) {
    return cheapestInStock
  }

  const cheapest = priced.sort(
    (a, b) =>
      a.calculated_price.calculated_amount -
      b.calculated_price.calculated_amount
  )[0]

  return cheapest ?? variants[0]
}

const extractOptionGroups = (variants: any[]): Record<string, string[]> => {
  const groups: Record<string, Set<string>> = {}

  variants.forEach((variant) => {
    ;(variant?.options ?? []).forEach((option: any) => {
      const title = option?.option?.title ?? option?.option_id ?? option?.title
      const value = option?.value
      if (!title || !value) {
        return
      }
      if (!groups[title]) {
        groups[title] = new Set()
      }
      groups[title].add(value)
    })
  })

  return Object.fromEntries(
    Object.entries(groups).map(([title, values]) => [
      title,
      Array.from(values).sort((a, b) => a.localeCompare(b)),
    ])
  )
}

export const toCatalogProduct = (product: any): CatalogProduct => {
  const variants = (product?.variants ?? []) as any[]

  const minVariant = variants
    .filter((variant) => variant?.calculated_price)
    .sort(
      (a, b) =>
        a.calculated_price.calculated_amount -
        b.calculated_price.calculated_amount
    )[0]

  const amount = minVariant?.calculated_price?.calculated_amount ?? null
  const originalAmount =
    minVariant?.calculated_price?.original_amount ?? null
  const currencyCode = minVariant?.calculated_price?.currency_code ?? "idr"

  const onSale =
    minVariant?.calculated_price?.price_list_type === "sale" ||
    (amount != null && originalAmount != null && originalAmount > amount)

  const inStock = variants.length === 0 ? true : variants.some(variantInStock)
  const addableVariant = pickAddableVariant(variants)

  const thumbnail = product?.thumbnail ?? product?.images?.[0]?.url ?? null
  const hoverImage =
    (product?.images ?? [])
      .map((image: any) => image?.url)
      .find((url: string | undefined) => url && url !== thumbnail) ?? null

  const categoryPairs = ((product?.categories ?? []) as any[])
    .map((category) => ({ id: category?.id, name: category?.name }))
    .filter(
      (category): category is { id: string; name: string } =>
        Boolean(category?.id && category?.name)
    )

  const optionGroups = extractOptionGroups(variants)
  const collection = product?.collection ?? null
  const tags = ((product?.tags ?? []) as any[])
    .map((tag) => tag?.value)
    .filter(Boolean)

  const searchText = [
    product?.title,
    collection?.title,
    ...categoryPairs.map((category) => category.name),
    ...Object.values(optionGroups).flat(),
    ...tags,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()

  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    thumbnail,
    hoverImage,
    priceLabel: amount != null ? formatCatalogMoney(amount, currencyCode) : null,
    originalPriceLabel:
      onSale && originalAmount != null
        ? formatCatalogMoney(originalAmount, currencyCode)
        : null,
    priceNumber: amount,
    onSale,
    isNew: product?.created_at
      ? Date.now() - new Date(product.created_at).getTime() <
        1000 * 60 * 60 * 24 * 45
      : false,
    inStock,
    variantId: addableVariant?.id ?? null,
    collectionId: product?.collection_id ?? collection?.id ?? null,
    collectionTitle: collection?.title ?? null,
    categoryIds: categoryPairs.map((category) => category.id),
    categoryNames: categoryPairs.map((category) => category.name),
    createdAt: product?.created_at ?? null,
    optionGroups,
    searchText,
  }
}

/* -------------------------------------------------------------------------- */
/* Facets + bounds                                                            */
/* -------------------------------------------------------------------------- */

export const extractCatalogOptionGroups = (
  products: CatalogProduct[]
): CatalogOptionGroup[] => {
  const groups: Record<string, Set<string>> = {}

  products.forEach((product) => {
    Object.entries(product.optionGroups).forEach(([title, values]) => {
      if (!groups[title]) {
        groups[title] = new Set()
      }
      values.forEach((value) => groups[title].add(value))
    })
  })

  return Object.entries(groups)
    .map(([title, values]) => ({
      title,
      values: Array.from(values).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

export const getCatalogPriceBounds = (
  products: CatalogProduct[]
): { min: number; max: number } => {
  const prices = products
    .map((product) => product.priceNumber)
    .filter((price): price is number => price != null && Number.isFinite(price))

  if (prices.length === 0) {
    return { min: 0, max: 0 }
  }

  return {
    min: Math.floor(Math.min(...prices)),
    max: Math.ceil(Math.max(...prices)),
  }
}

/* -------------------------------------------------------------------------- */
/* Scope + filtering                                                          */
/* -------------------------------------------------------------------------- */

export type CatalogScope = {
  categoryId?: string | null
  collectionId?: string | null
}

/** Converts the URL query into the semantic filter criteria used by filtering. */
export const toCatalogCriteria = (
  query: CatalogQuery,
  scope: CatalogScope = {}
) => ({
  q: query.q.toLowerCase(),
  categoryId: scope.categoryId ?? query.categoryId,
  collectionId: scope.collectionId ?? query.collectionId,
  minPrice: query.minPrice,
  maxPrice: query.maxPrice,
  inStockOnly: query.inStockOnly,
  options: query.options
    .map(decodeOptionFacet)
    .filter((facet): facet is { title: string; value: string } => !!facet),
})

export const filterCatalogProducts = (
  products: CatalogProduct[],
  criteria: ReturnType<typeof toCatalogCriteria>
): CatalogProduct[] => {
  // Group selected option values by title so multiple values within one option
  // act as OR, while different options act as AND.
  const optionsByTitle = new Map<string, Set<string>>()
  criteria.options.forEach(({ title, value }) => {
    if (!optionsByTitle.has(title)) {
      optionsByTitle.set(title, new Set())
    }
    optionsByTitle.get(title)!.add(value)
  })

  return products.filter((product) => {
    if (criteria.q && !product.searchText.includes(criteria.q)) {
      return false
    }

    if (
      criteria.categoryId &&
      !product.categoryIds.includes(criteria.categoryId)
    ) {
      return false
    }

    if (
      criteria.collectionId &&
      product.collectionId !== criteria.collectionId
    ) {
      return false
    }

    if (criteria.inStockOnly && !product.inStock) {
      return false
    }

    if (criteria.minPrice != null || criteria.maxPrice != null) {
      if (product.priceNumber == null) {
        return false
      }
      if (criteria.minPrice != null && product.priceNumber < criteria.minPrice) {
        return false
      }
      if (criteria.maxPrice != null && product.priceNumber > criteria.maxPrice) {
        return false
      }
    }

    for (const [title, values] of optionsByTitle) {
      const productValues = product.optionGroups[title] ?? []
      if (!productValues.some((value) => values.has(value))) {
        return false
      }
    }

    return true
  })
}

export const sortCatalogProducts = (
  products: CatalogProduct[],
  sort: CatalogSortKey,
  q = ""
): CatalogProduct[] => {
  const list = [...products]

  switch (sort) {
    case "price_asc":
      return list.sort(
        (a, b) =>
          (a.priceNumber ?? Number.POSITIVE_INFINITY) -
          (b.priceNumber ?? Number.POSITIVE_INFINITY)
      )
    case "price_desc":
      return list.sort(
        (a, b) =>
          (b.priceNumber ?? Number.NEGATIVE_INFINITY) -
          (a.priceNumber ?? Number.NEGATIVE_INFINITY)
      )
    case "newest":
      return list.sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime()
      )
    case "name_asc":
      return list.sort((a, b) => a.title.localeCompare(b.title))
    case "sale":
      return list.sort((a, b) => {
        if (a.onSale === b.onSale) {
          return 0
        }
        return a.onSale ? -1 : 1
      })
    case "relevance":
    default: {
      if (!q) {
        return list
      }
      // Rank title-prefix matches first, then title matches, then the rest.
      const needle = q.toLowerCase()
      return list.sort((a, b) => {
        const score = (product: CatalogProduct) => {
          const title = product.title.toLowerCase()
          if (title.startsWith(needle)) return 0
          if (title.includes(needle)) return 1
          return 2
        }
        return score(a) - score(b)
      })
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Active filter chips                                                        */
/* -------------------------------------------------------------------------- */

export type CatalogChip = {
  /** Chip key used to know how to remove it. */
  kind: "q" | "cat" | "col" | "price" | "stock" | "opt"
  label: string
  /** Present for option chips. */
  facet?: string
}

export const buildCatalogChips = (
  query: CatalogQuery,
  products: CatalogProduct[],
  collections: CatalogCollection[],
  categories: CatalogCategory[]
): CatalogChip[] => {
  const chips: CatalogChip[] = []

  if (query.q) {
    chips.push({ kind: "q", label: `“${query.q}”` })
  }

  if (query.categoryId) {
    const name =
      categories.find((category) => category.id === query.categoryId)?.name ??
      "Kategori"
    chips.push({ kind: "cat", label: name })
  }

  if (query.collectionId) {
    const title =
      collections.find((collection) => collection.id === query.collectionId)
        ?.title ?? "Koleksi"
    chips.push({ kind: "col", label: title })
  }

  if (query.minPrice != null || query.maxPrice != null) {
    const min = query.minPrice != null ? formatCatalogMoney(query.minPrice) : null
    const max = query.maxPrice != null ? formatCatalogMoney(query.maxPrice) : null
    const label =
      min && max ? `${min} – ${max}` : min ? `≥ ${min}` : `≤ ${max}`
    chips.push({ kind: "price", label })
  }

  if (query.inStockOnly) {
    chips.push({ kind: "stock", label: "Ready stock" })
  }

  query.options.forEach((facet) => {
    const decoded = decodeOptionFacet(facet)
    if (decoded) {
      chips.push({ kind: "opt", label: `${decoded.title}: ${decoded.value}`, facet })
    }
  })

  void products
  return chips
}
