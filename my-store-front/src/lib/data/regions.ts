"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { getCacheOptions } from "./cookies"

const REGIONS_REVALIDATE_SECONDS = Number(
  process.env.REGIONS_REVALIDATE_SECONDS ?? 60
)

/**
 * Public region list, cached with a short revalidate window and shared across
 * visitors. A failing backend degrades to an empty list instead of throwing, so
 * the header (and any page that maps over regions) can never crash.
 */
export const listRegions = async (): Promise<HttpTypes.StoreRegion[]> => {
  const next = {
    ...(await getCacheOptions("regions")),
    revalidate: REGIONS_REVALIDATE_SECONDS,
  }

  return sdk.client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      next,
    })
    .then(({ regions }) => regions ?? [])
    .catch(() => [])
}

export const retrieveRegion = async (id: string) => {
  const next = {
    ...(await getCacheOptions(["regions", id].join("-"))),
    revalidate: REGIONS_REVALIDATE_SECONDS,
  }

  return sdk.client
    .fetch<{ region: HttpTypes.StoreRegion }>(`/store/regions/${id}`, {
      method: "GET",
      next,
    })
    .then(({ region }) => region)
    .catch(medusaError)
}

export const getRegion = async (countryCode: string) => {
  try {
    const regions = await listRegions()

    if (!regions) {
      return null
    }

    // `listRegions` is fetch-cached (and deduped within a render), so a plain
    // lookup beats a process-wide Map that could pin a stale region forever.
    if (countryCode) {
      return (
        regions.find((r) =>
          r.countries?.some((c) => c.iso_2 === countryCode)
        ) ?? null
      )
    }

    return (
      regions.find((r) => r.countries?.some((c) => c.iso_2 === "us")) ??
      regions[0]
    )
  } catch (e: any) {
    return null
  }
}
