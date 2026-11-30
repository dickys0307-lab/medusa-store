export const RIBBON_TYPES = ["flash_sale", "hot_sale", "top_pick"] as const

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

export const normalizeRibbonType = (value?: string | null): string => {
  const candidate = (value ?? "flash_sale").trim().toLowerCase()
  return (RIBBON_TYPES as readonly string[]).includes(candidate)
    ? candidate
    : "flash_sale"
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
