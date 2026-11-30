"use server"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"

import { getCacheOptions } from "./cookies"

const VARIANTS_REVALIDATE_SECONDS = Number(
  process.env.VARIANTS_REVALIDATE_SECONDS ?? 60
)

export const retrieveVariant = async (
  variant_id: string
): Promise<HttpTypes.StoreProductVariant | null> => {
  const next = {
    ...(await getCacheOptions("variants")),
    revalidate: VARIANTS_REVALIDATE_SECONDS,
  }

  return await sdk.client
    .fetch<{ variant: HttpTypes.StoreProductVariant }>(
      `/store/product-variants/${variant_id}`,
      {
        method: "GET",
        query: {
          fields: "*images",
        },
        next,
      }
    )
    .then(({ variant }) => variant)
    .catch(() => null)
}
