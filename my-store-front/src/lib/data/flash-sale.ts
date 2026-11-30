import { cache } from "react"

import { getLocaleHeader } from "@lib/util/get-locale-header"
import { normalizeRibbonType, RIBBON_ORDER, type RibbonType } from "@lib/util/ribbon"

export type StoreFlashSaleItem = {
  id: string
  product_id: string
  variant_id: string | null
  title: string | null
  type: string
  sale_price: number | null
  original_price: number | null
  discount_percent: number | null
  status: string
  starts_at: string | null
  ends_at: string | null
}

export type ProductRibbon = {
  type: RibbonType
  /** Custom label from the admin, falling back to the preset label. */
  label: string | null
  endsAt: string | null
}

const BACKEND_URL = (
  process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"
)
  .trim()
  .replace(/\/+$/, "")

const PUBLISHABLE_KEY = (
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ??
  process.env.MEDUSA_PUBLISHABLE_KEY ??
  ""
).trim()

const FLASH_SALE_TIMEOUT_MS =
  Number(process.env.MEDUSA_FETCH_TIMEOUT_MS) || 60000

const FLASH_SALE_REVALIDATE_SECONDS = Number(
  process.env.FLASH_SALE_REVALIDATE_SECONDS ?? 60
)

/**
 * Fetch the live flash sale / ribbon entries from the backend module.
 *
 * This deliberately uses a raw `fetch` instead of the shared SDK client. The
 * SDK parses the body with `response.json()` and re-throws on any transport or
 * parse failure, which used to surface as an unhandled `TypeError: fetch failed`
 * on the storefront whenever the Medusa backend was restarting or slow. Here
 * every failure mode — network error, timeout, non-2xx status, empty or
 * non-JSON body — is caught and turned into an empty list, so the section
 * simply hides instead of crashing the page.
 *
 * Wrapped in `cache()` so every product card rendered during a single request
 * shares one network call — component-level ribbons stay cheap even on pages
 * that render dozens of products.
 */
export const listFlashSaleItems = cache(
  async (): Promise<StoreFlashSaleItem[]> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FLASH_SALE_TIMEOUT_MS)

    try {
      const headers: Record<string, string> = { accept: "application/json" }

      if (PUBLISHABLE_KEY) {
        headers["x-publishable-api-key"] = PUBLISHABLE_KEY
      }

      try {
        const locale = (await getLocaleHeader())["x-medusa-locale"]
        if (locale) {
          headers["x-medusa-locale"] = locale
        }
      } catch {
        // Locale is a nicety here; never let it block the fetch.
      }

      const res = await fetch(`${BACKEND_URL}/store/flash-sale`, {
        method: "GET",
        headers,
        // Public catalogue data: share one cached entry across visitors and
        // revalidate in the background so navigation never waits on :9000.
        next: { revalidate: FLASH_SALE_REVALIDATE_SECONDS },
        signal: controller.signal,
      })

      // Never parse a body we are not sure is OK — an error page or an empty
      // 204 would otherwise blow up inside JSON.parse.
      if (!res.ok) {
        return []
      }

      const text = await res.text()
      if (!text.trim()) {
        return []
      }

      let data: unknown
      try {
        data = JSON.parse(text)
      } catch {
        return []
      }

      const items = (data as { items?: unknown })?.items
      if (!Array.isArray(items)) {
        return []
      }

      return (items as StoreFlashSaleItem[]).filter(
        (item) => item && typeof item.product_id === "string"
      )
    } catch {
      // Network error, abort/timeout, DNS failure — all treated as "no deals".
      return []
    } finally {
      clearTimeout(timer)
    }
  }
)

/**
 * Builds a `product_id -> ribbon` map. When a product matches several ribbons
 * the highest priority one wins (Flash Sale > Hot Sale > Top Pick).
 */
export const getProductRibbonMap = cache(
  async (): Promise<Record<string, ProductRibbon>> => {
    const items = await listFlashSaleItems()
    const map: Record<string, ProductRibbon> = {}

    for (const item of items) {
      const type = normalizeRibbonType(item.type)
      if (!type || !item.product_id) {
        continue
      }

      const current = map[item.product_id]
      if (
        !current ||
        RIBBON_ORDER.indexOf(type) < RIBBON_ORDER.indexOf(current.type)
      ) {
        map[item.product_id] = {
          type,
          label: item.title?.trim() || null,
          endsAt: item.ends_at,
        }
      }
    }

    return map
  }
)

/** Product IDs that currently have a real Flash Sale discount. */
export const getFlashSaleProductIds = cache(async (): Promise<string[]> => {
  const items = await listFlashSaleItems()
  return items
    .filter((item) => normalizeRibbonType(item.type) === "flash_sale")
    .map((item) => item.product_id)
})

/** The soonest active flash sale end date, used for the homepage countdown. */
export const getFlashSaleEndDate = cache(async (): Promise<string | null> => {
  const items = await listFlashSaleItems()
  const ends = items
    .map((item) => item.ends_at)
    .filter((value): value is string => Boolean(value))
    .sort()

  return ends[0] ?? null
})
