"use server"

import { sdk } from "@lib/config"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getCacheOptions } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

/**
 * Cache window (in seconds) for storefront product queries.
 *
 * Product listings are identical for every visitor in a region, so they are
 * safe to cache for a short window. 60s keeps admin edits and inventory
 * changes fresh while removing the per-navigation round trips that made the
 * store and collection pages feel slow. Set the env var to 0 to opt out.
 */
const PRODUCTS_REVALIDATE_SECONDS = Number(
  process.env.PRODUCTS_REVALIDATE_SECONDS ?? 60
)

const SALES_CHANNEL_ID = process.env.NEXT_PUBLIC_SALES_CHANNEL_ID

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  countryCode?: string
  regionId?: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required")
  }

  const limit = queryParams?.limit || 12
  const _pageParam = Math.max(pageParam, 1)
  const offset = _pageParam === 1 ? 0 : (_pageParam - 1) * limit

  let region: HttpTypes.StoreRegion | undefined | null

  if (countryCode) {
    region = await getRegion(countryCode)
  } else {
    region = await retrieveRegion(regionId!)
  }

  if (!region) {
    return {
      response: { products: [], count: 0 },
      nextPage: null,
    }
  }

  const next = {
    ...(await getCacheOptions("products")),
    revalidate: PRODUCTS_REVALIDATE_SECONDS,
  }

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          // Scope the query to the active region so prices resolve for the
          // visitor's currency. The store API additionally scopes results to
          // the sales channel linked to the publishable key, which is why
          // products must be assigned to that channel in the Medusa admin.
          region_id: region?.id,
          ...(SALES_CHANNEL_ID
            ? { sales_channel_id: SALES_CHANNEL_ID }
            : {}),
          fields:
            "*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags,",
          ...queryParams,
        },
        next,
      }
    )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null

      return {
        response: {
          products,
          count,
        },
        nextPage: nextPage,
        queryParams,
      }
    })
}

/**
 * Fetches the full catalogue for the active region, sorts it based on the
 * sortBy parameter, then returns the requested page. Paginating the source
 * query (instead of hard-capping it at 100) keeps every published product
 * reachable on the store and collection pages.
 */
export const listProductsWithSort = async ({
  page = 0,
  queryParams,
  sortBy = "created_at",
  countryCode,
}: {
  page?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
  sortBy?: SortOptions
  countryCode: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
}> => {
  const limit = queryParams?.limit || 12

  const allProducts: HttpTypes.StoreProduct[] = []
  let count = 0
  let fetchPage = 1

  while (true) {
    const { response, nextPage } = await listProducts({
      pageParam: fetchPage,
      queryParams: {
        ...queryParams,
        limit: 100,
      },
      countryCode,
    })

    allProducts.push(...response.products)
    count = response.count

    if (!nextPage || response.products.length === 0) {
      break
    }

    fetchPage = nextPage
  }

  const sortedProducts = sortProducts(allProducts, sortBy)

  const offset = (page - 1) * limit

  const nextPage = count > offset + limit ? page + 1 : null

  const paginatedProducts = sortedProducts.slice(offset, offset + limit)

  return {
    response: {
      products: paginatedProducts,
      count,
    },
    nextPage,
    queryParams,
  }
}
