import { Metadata } from "next"
import { HttpTypes } from "@medusajs/types"

import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import CollectionsCatalog from "@modules/collections/components/catalog"
import type {
  CatalogCategory,
  CatalogCollection,
  CatalogProduct,
} from "@modules/collections/components/catalog"

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Browse every published product, filter by category, and sort by price.",
}

const PRODUCT_PAGE_SIZE = 100
const MAX_PRODUCT_PAGES = 20
const PRODUCT_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*images,*collection,*categories"

type Props = {
  params: Promise<{ countryCode: string }>
}

const formatMoney = (amount: number, currencyCode: string) => {
  const code = (currencyCode || "idr").toLowerCase()
  const isIdr = code === "idr"

  return new Intl.NumberFormat(isIdr ? "id-ID" : "en-US", {
    style: "currency",
    currency: code.toUpperCase(),
    minimumFractionDigits: isIdr ? 0 : undefined,
    maximumFractionDigits: isIdr ? 0 : 2,
  }).format(amount)
}

/**
 * Fetches every page of published products for the active region. The store
 * API paginates at 100 items per request, so a single call can silently hide
 * part of the catalogue once the shop grows past that limit.
 */
async function fetchAllProducts(countryCode: string) {
  const products: HttpTypes.StoreProduct[] = []
  let page = 1

  while (page <= MAX_PRODUCT_PAGES) {
    const { response, nextPage } = await listProducts({
      pageParam: page,
      queryParams: {
        limit: PRODUCT_PAGE_SIZE,
        fields: PRODUCT_FIELDS,
      },
      countryCode,
    })

    products.push(...response.products)

    if (!nextPage || response.products.length === 0) {
      break
    }

    page = nextPage
  }

  return products
}

const toCatalogProduct = (product: any): CatalogProduct => {
  const variants = (product.variants ?? []) as any[]
  const pricedVariants = variants
    .filter((variant) => variant?.calculated_price)
    .sort(
      (a, b) =>
        a.calculated_price.calculated_amount -
        b.calculated_price.calculated_amount
    )

  const pricedVariant = pricedVariants[0]
  const addableVariant = pricedVariant ?? variants[0]

  const amount = pricedVariant?.calculated_price?.calculated_amount ?? null
  const originalAmount =
    pricedVariant?.calculated_price?.original_amount ?? null
  const currencyCode =
    pricedVariant?.calculated_price?.currency_code ?? "idr"

  const onSale =
    pricedVariant?.calculated_price?.price_list_type === "sale" ||
    (amount != null && originalAmount != null && originalAmount > amount)

  const inStock =
    !addableVariant?.manage_inventory ||
    addableVariant?.inventory_quantity == null ||
    addableVariant.inventory_quantity > 0

  const thumbnail = product.thumbnail ?? product.images?.[0]?.url ?? null
  const hoverImage =
    (product.images ?? [])
      .map((image: any) => image?.url)
      .find(
        (url: string | undefined) => url && url !== thumbnail
      ) ?? null

  const categories = (product.categories ?? []) as any[]
  const categoryPairs = categories
    .map((category) => ({ id: category?.id, name: category?.name }))
    .filter(
      (category): category is { id: string; name: string } =>
        Boolean(category.id && category.name)
    )
  const collection = product.collection ?? null

  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    thumbnail,
    hoverImage,
    price: amount != null ? formatMoney(amount, currencyCode) : null,
    originalPrice:
      onSale && originalAmount != null
        ? formatMoney(originalAmount, currencyCode)
        : null,
    priceNumber: amount,
    onSale,
    isNew: product.created_at
      ? Date.now() - new Date(product.created_at).getTime() <
        1000 * 60 * 60 * 24 * 45
      : false,
    inStock,
    variantId: addableVariant?.id ?? null,
    collectionId: product.collection_id ?? collection?.id ?? null,
    collectionTitle: collection?.title ?? null,
    categoryIds: categoryPairs.map((category) => category.id),
    categoryNames: categoryPairs.map((category) => category.name),
    createdAt: product.created_at ?? null,
  }
}

export default async function CollectionsPage(props: Props) {
  const { countryCode } = await props.params

  let collections: HttpTypes.StoreCollection[] = []
  try {
    const result = await listCollections({ fields: "id, handle, title" })
    collections = result.collections ?? []
  } catch {
    collections = []
  }

  let rawProducts: HttpTypes.StoreProduct[] = []
  try {
    const region = await getRegion(countryCode)
    if (region) {
      rawProducts = await fetchAllProducts(countryCode)
    }
  } catch {
    rawProducts = []
  }

  const products = rawProducts.map(toCatalogProduct)

  const collectionCards: CatalogCollection[] = collections.map(
    (collection) => ({
      id: collection.id,
      handle: collection.handle,
      title: collection.title,
      productCount: products.filter(
        (product) => product.collectionId === collection.id
      ).length,
    })
  )

  const categoryMap = new Map<string, string>()
  products.forEach((product) => {
    product.categoryIds.forEach((id, index) => {
      const name = product.categoryNames[index]
      if (name) {
        categoryMap.set(id, name)
      }
    })
  })

  const categories: CatalogCategory[] = Array.from(
    categoryMap,
    ([id, name]) => ({ id, name })
  ).sort((a, b) => a.name.localeCompare(b.name))

  return (
    <CollectionsCatalog
      products={products}
      collections={collectionCards}
      categories={categories}
      countryCode={countryCode}
    />
  )
}
