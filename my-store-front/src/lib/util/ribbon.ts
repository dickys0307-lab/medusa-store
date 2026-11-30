import { BRAND_GOLD, BRAND_NAVY } from "@lib/brand"

/**
 * Ribbon/badge types supported by the storefront. Kept in sync with the
 * backend `flashSale` module (see `src/modules/flash-sale`).
 */
export type RibbonType = "flash_sale" | "hot_sale" | "top_pick"

export type RibbonPreset = {
  label: string
  background: string
  color: string
  border: string
}

/**
 * Presets drawn strictly from the Norda palette (Deep Navy + Warm Gold) so
 * ribbons never break the brand identity. Flash Sale uses a solid gold pill,
 * Hot Sale a solid navy pill, and Top Pick an outlined navy pill — three
 * clearly distinguishable treatments.
 */
export const RIBBON_PRESETS: Record<RibbonType, RibbonPreset> = {
  flash_sale: {
    label: "FLASH SALE",
    background: BRAND_GOLD,
    color: BRAND_NAVY,
    border: BRAND_GOLD,
  },
  hot_sale: {
    label: "HOT SALE",
    background: BRAND_NAVY,
    color: "#FFFFFF",
    border: BRAND_NAVY,
  },
  top_pick: {
    label: "TOP PICK",
    background: "#FFFFFF",
    color: BRAND_NAVY,
    border: BRAND_NAVY,
  },
}

export const RIBBON_ORDER: RibbonType[] = ["flash_sale", "hot_sale", "top_pick"]

/** Normalises the free-form type stored in the backend to a known ribbon. */
export const normalizeRibbonType = (value?: string | null): RibbonType | null => {
  if (!value) {
    return null
  }

  const candidate = value.trim().toLowerCase().replace(/[\s-]+/g, "_")

  if (candidate === "flash_sale" || candidate === "flashsale") {
    return "flash_sale"
  }
  if (candidate === "hot_sale" || candidate === "hotsale") {
    return "hot_sale"
  }
  if (candidate === "top_pick" || candidate === "toppick" || candidate === "top") {
    return "top_pick"
  }

  return null
}
