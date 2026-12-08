"use server"

import { HttpTypes } from "@medusajs/types"

import {
  CATALOG_PRODUCT_FIELDS,
  toCatalogProduct,
  type CatalogCategory,
  type CatalogCollection,
  type CatalogProduct,
} from "@lib/util/catalog"

import { listCollections } from "./collections"
import { listProducts } from "./products"
import { getRegion } from "./regions"

/**
 * Single server-side entry point that powers every browse/search page.
 *
 * It publishes the region-scoped catalogue together with the collection and
 * category facets so the client `CatalogBrowser` can run keyword search,
 * filtering and sorting instantly (no round trips per keystroke). Optional
 * `scope` narrows the source query server-side for collection / category
 * landing pages, which keeps those payloads small.
 */

export type CatalogScope = {
  collectionId?: string
  categoryId?: string
}

export type CatalogData = {
  products: CatalogProduct[]
  collections: CatalogCollection[]
  categories: CatalogCategory[]
}

const CATALOG_PAGE_SIZE = 100
const CATALOG_MAX_PAGES = 30

const fetchCatalogProducts = async ({
  countryCode,
  collectionId,
  categoryId,
}: {
  countryCode: string
  collectionId?: string
  categoryId?: string
}): Promise<HttpTypes.StoreProduct[]> => {
  const products: HttpTypes.StoreProduct[] = []
  let page = 1

  while (page <= CATALOG_MAX_PAGES) {
    const { response, nextPage } = await listProducts({
      pageParam: page,
      queryParams: {
        limit: CATALOG_PAGE_SIZE,
        fields: CATALOG_PRODUCT_FIELDS,
        ...(collectionId ? { collection_id: [collectionId] } : {}),
        ...(categoryId ? { category_id: [categoryId] } : {}),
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

export const getCatalogData = async (
  countryCode: string,
  scope: CatalogScope = {}
): Promise<CatalogData> => {
  const region = await getRegion(countryCode).catch(() => null)

  if (!region) {
    return { products: [], collections: [], categories: [] }
  }

  let rawProducts: HttpTypes.StoreProduct[] = []
  try {
    rawProducts = await fetchCatalogProducts({
      countryCode,
      collectionId: scope.collectionId,
      categoryId: scope.categoryId,
    })
  } catch {
    rawProducts = []
  }

  const products = rawProducts.map(toCatalogProduct)

  let rawCollections: HttpTypes.StoreCollection[] = []
  try {
    const result = await listCollections({ fields: "id, handle, title" })
    rawCollections = result.collections ?? []
  } catch {
    rawCollections = []
  }

  const collections: CatalogCollection[] = rawCollections.map((collection) => ({
    id: collection.id,
    handle: collection.handle,
    title: collection.title,
    productCount: products.filter(
      (product) => product.collectionId === collection.id
    ).length,
  }))

  // Derive the category facet from the loaded products so empty categories are
  // never offered as a dead-end filter.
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

  return { products, collections, categories }
}
