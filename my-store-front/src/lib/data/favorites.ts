"use server"

import { sdk } from "@lib/config"
import { CATALOG_PRODUCT_FIELDS, toCatalogProduct } from "@lib/util/catalog"
import type { CatalogProduct } from "@lib/util/catalog"
import { revalidateTag } from "next/cache"

import { getAuthHeaders, getCacheTag } from "./cookies"
import { listProducts } from "./products"

/**
 * Key under `customer.metadata` where the wishlist is persisted. Storing the
 * product ids on the existing customer record keeps favourites portable across
 * devices without introducing a dedicated table / migration.
 */
const FAVORITES_METADATA_KEY = "favorites"

const normalizeFavoriteIds = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return []
  }

  return Array.from(
    new Set(
      value
        .map((entry) => String(entry))
        .filter((entry) => entry.length > 0)
    )
  )
}

type FavoriteIdsResult = {
  authenticated: boolean
  ids: string[]
}

/**
 * Reads the signed-in customer's wishlist from `customer.metadata`. Returns
 * `authenticated: false` for guests so the caller keeps using the browser copy.
 */
export const getFavoriteIds = async (): Promise<FavoriteIdsResult> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!("authorization" in headers)) {
    return { authenticated: false, ids: [] }
  }

  try {
    const { customer } = await sdk.store.customer.retrieve({}, headers)
    const metadata =
      (customer?.metadata as Record<string, unknown> | null) ?? {}

    return {
      authenticated: true,
      ids: normalizeFavoriteIds(metadata[FAVORITES_METADATA_KEY]),
    }
  } catch {
    return { authenticated: false, ids: [] }
  }
}

/**
 * Resolves wishlist ids into catalog products. The client calls this after the
 * wishlist reconciles so a list that only exists in localStorage (guest picks,
 * a click made before the metadata response arrived, or a failed save) still
 * renders instead of showing the empty state.
 */
export const getFavoriteProducts = async ({
  ids,
  countryCode,
}: {
  ids: string[]
  countryCode: string
}): Promise<CatalogProduct[]> => {
  const clean = normalizeFavoriteIds(ids)

  if (clean.length === 0 || !countryCode) {
    return []
  }

  const { response } = await listProducts({
    countryCode,
    queryParams: {
      id: clean,
      limit: clean.length,
      fields: CATALOG_PRODUCT_FIELDS,
    },
  })

  const byId = new Map(
    (response.products ?? []).map((product) => [product.id, product])
  )

  return clean
    .map((id) => byId.get(id))
    .filter((product): product is NonNullable<typeof product> => !!product)
    .map((product) => toCatalogProduct(product))
}

/**
 * Persists the wishlist onto `customer.metadata` for signed-in customers.
 * Existing metadata keys are preserved so unrelated data (e.g. refund account)
 * is never wiped. Guests are a no-op — their list lives in the browser and is
 * merged into the account the next time they sign in.
 */
export const saveFavoriteIds = async (
  ids: string[]
): Promise<{ success: boolean; ids: string[]; error: string | null }> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const clean = normalizeFavoriteIds(ids)

  if (!("authorization" in headers)) {
    return { success: true, ids: clean, error: null }
  }

  try {
    let existingMetadata: Record<string, unknown> = {}
    try {
      const { customer } = await sdk.store.customer.retrieve({}, headers)
      existingMetadata =
        (customer?.metadata as Record<string, unknown> | null) ?? {}
    } catch {
      existingMetadata = {}
    }

    await sdk.store.customer.update(
      {
        metadata: {
          ...existingMetadata,
          [FAVORITES_METADATA_KEY]: clean,
        },
      },
      {},
      headers
    )

    const cacheTag = await getCacheTag("customers")
    if (cacheTag) {
      revalidateTag(cacheTag)
    }

    return { success: true, ids: clean, error: null }
  } catch (error: any) {
    return {
      success: false,
      ids: clean,
      error: error?.message || "Gagal menyimpan favorit.",
    }
  }
}
