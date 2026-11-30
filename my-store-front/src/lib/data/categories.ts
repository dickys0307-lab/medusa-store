import { cache } from "react"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { getCacheOptions } from "./cookies"

const CATEGORIES_REVALIDATE_SECONDS = Number(
  process.env.CATEGORIES_REVALIDATE_SECONDS ?? 60
)

/**
 * Public category list. `cache()` dedupes the call within a single render and
 * the short revalidate window keeps it fresh without hitting :9000 on every
 * navigation; a failing backend degrades to an empty list.
 */
export const listCategories = cache(
  async (query?: Record<string, any>): Promise<HttpTypes.StoreProductCategory[]> => {
    const next = {
      ...(await getCacheOptions("categories")),
      revalidate: CATEGORIES_REVALIDATE_SECONDS,
    }

    const limit = query?.limit || 100

    return sdk.client
      .fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
        "/store/product-categories",
        {
          query: {
            fields:
              "*category_children, *products, *parent_category, *parent_category.parent_category",
            limit,
            ...query,
          },
          next,
        }
      )
      .then(({ product_categories }) => product_categories ?? [])
      .catch(() => [])
  }
)

export const getCategoryByHandle = async (categoryHandle: string[]) => {
  const handle = `${categoryHandle.join("/")}`

  const next = {
    ...(await getCacheOptions("categories")),
    revalidate: CATEGORIES_REVALIDATE_SECONDS,
  }

  return sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      `/store/product-categories`,
      {
        query: {
          fields: "*category_children, *products",
          handle,
        },
        next,
      }
    )
    .then(({ product_categories }) => product_categories[0])
    .catch(() => undefined)
}
