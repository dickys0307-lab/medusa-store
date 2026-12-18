export const RIBBON_TYPES = ["flash_sale", "hot_sale", "top_pick"] as const

/** Badge tints accepted by `@medusajs/ui`'s Badge/StatusBadge components. */
export const RIBBON_BADGE_COLORS = [
  "grey",
  "green",
  "red",
  "orange",
  "blue",
  "purple",
] as const

/** A ribbon code is a lowercase slug: letters, digits and underscores. */
export const RIBBON_SLUG_PATTERN = /^[a-z][a-z0-9_]*$/

export type FlashSaleBody = {
  product_id?: string
  variant_id?: string | null
  product_title?: string | null
  variant_title?: string | null
  title?: string | null
  type?: string
  status?: string
  sale_price?: number | string | null
  original_price?: number | string | null
  discount_percent?: number | string | null
  starts_at?: string | null
  ends_at?: string | null
}

export const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.round(parsed) : null
}

/**
 * Normalises a ribbon type into a slug. The three built-ins are always allowed;
 * any other value is kept when it is a valid slug so admin-created custom
 * ribbons pass through instead of collapsing to "flash_sale".
 */
export const normalizeRibbonType = (value?: string | null): string => {
  const candidate = (value ?? "flash_sale")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")

  if ((RIBBON_TYPES as readonly string[]).includes(candidate)) {
    return candidate
  }

  return RIBBON_SLUG_PATTERN.test(candidate) ? candidate : "flash_sale"
}

/** Turns a free-form label into a stored ribbon code (slug). */
export const toRibbonCode = (value?: string | null): string =>
  (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")

/** Clamps a badge color to one supported by the admin UI. */
export const normalizeRibbonColor = (value?: string | null): string => {
  const candidate = (value ?? "").trim().toLowerCase()
  return (RIBBON_BADGE_COLORS as readonly string[]).includes(candidate)
    ? candidate
    : "grey"
}

export const normalizeStatus = (value?: string | null): string =>
  value === "inactive" ? "inactive" : "active"

export const toDate = (value: unknown): Date | null => {
  if (!value) {
    return null
  }
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? null : date
}
