/**
 * Shared types + normalisers for the membership module.
 */

export const MEMBERSHIP_PROVIDERS = ["midtrans", "xendit", "manual"] as const
export type MembershipProvider = (typeof MEMBERSHIP_PROVIDERS)[number]

export const MEMBERSHIP_STATUSES = ["pending", "active", "expired"] as const
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number]

export const VOUCHER_DISCOUNT_TYPES = [
  "percentage",
  "fixed",
  "free_shipping",
] as const
export type VoucherDiscountType = (typeof VOUCHER_DISCOUNT_TYPES)[number]

/**
 * Who may redeem a voucher / promotion.
 *
 *  - general -> usable by anyone, no membership required.
 *  - member  -> restricted to active VIP members (appears in the member wallet
 *               and can be bundled into a Membership plan).
 *  - both    -> usable by anyone AND eligible to be bundled into a plan.
 */
export const VOUCHER_TARGETS = ["general", "member", "both"] as const
export type VoucherTarget = (typeof VOUCHER_TARGETS)[number]

/** Metadata key on a Medusa promotion that stores the access target. */
export const PROMOTION_TARGET_KEY = "target_audience"

export type VoucherTemplate = {
  title: string
  description?: string | null
  discount_type: VoucherDiscountType
  discount_value: number
  min_purchase?: number | null
  valid_days?: number
  /**
   * Id of the Promotions entry this template was picked from. When present the
   * activation flow reuses that promotion instead of minting a new one, which
   * is how selected vouchers from Promotions flow into a VIP plan.
   */
  promotion_id?: string | null
}

/** Absolute-fallback plan, used by the seed script and the plans endpoint. */
export const DEFAULT_MEMBERSHIP_PLAN = {
  name: "Norda VIP Pass",
  description:
    "Keanggotaan VIP Norda — hemat di setiap belanja dengan paket voucher eksklusif selama 30 hari.",
  price: 29000,
  duration_days: 30,
  benefits: [
    "Voucher Diskon Belanja 15%",
    "Voucher Potongan Rp 25.000",
    "Voucher Gratis Ongkir s/d Rp 20.000",
    "Akses promo & drop eksklusif member",
  ],
  voucher_templates: [
    {
      title: "Diskon Belanja 15%",
      description: "Potongan 15% untuk pembelian produk pilihan Norda.",
      discount_type: "percentage",
      discount_value: 15,
      min_purchase: null,
      valid_days: 30,
    },
    {
      title: "Potongan Rp 25.000",
      description: "Potongan langsung Rp 25.000 untuk belanja minimal Rp 150.000.",
      discount_type: "fixed",
      discount_value: 25000,
      min_purchase: 150000,
      valid_days: 30,
    },
    {
      title: "Gratis Ongkir s/d Rp 20.000",
      description: "Subsidi biaya pengiriman hingga Rp 20.000.",
      discount_type: "free_shipping",
      discount_value: 20000,
      min_purchase: null,
      valid_days: 30,
    },
  ] satisfies VoucherTemplate[],
} as const

export const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.round(parsed) : null
}

export const toDate = (value: unknown): Date | null => {
  if (!value) {
    return null
  }
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? null : date
}

export const normalizeProvider = (value?: string | null): MembershipProvider => {
  const candidate = (value ?? "").trim().toLowerCase()
  return (MEMBERSHIP_PROVIDERS as readonly string[]).includes(candidate)
    ? (candidate as MembershipProvider)
    : "manual"
}

export const normalizeDiscountType = (
  value?: string | null
): VoucherDiscountType => {
  const candidate = (value ?? "").trim().toLowerCase()
  return (VOUCHER_DISCOUNT_TYPES as readonly string[]).includes(candidate)
    ? (candidate as VoucherDiscountType)
    : "percentage"
}

export const normalizeVoucherTarget = (
  value?: string | null
): VoucherTarget => {
  const candidate = (value ?? "").trim().toLowerCase()
  return (VOUCHER_TARGETS as readonly string[]).includes(candidate)
    ? (candidate as VoucherTarget)
    : "general"
}

/**
 * Reads the access target off a promotion's metadata, defaulting to
 * `general` so promotions created before this feature stay usable by anyone.
 */
export const readPromotionTarget = (
  metadata?: Record<string, unknown> | null
): VoucherTarget => {
  const raw = metadata?.[PROMOTION_TARGET_KEY]
  return normalizeVoucherTarget(typeof raw === "string" ? raw : null)
}

export const normalizeVoucherTemplates = (value: unknown): VoucherTemplate[] => {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map((entry): VoucherTemplate | null => {
      const record = (entry ?? {}) as Record<string, unknown>
      const title = String(record.title ?? "").trim()
      const discountType = normalizeDiscountType(
        record.discount_type as string | undefined
      )
      const discountValue = toNumber(record.discount_value) ?? 0

      if (!title || discountValue <= 0) {
        return null
      }

      return {
        title,
        description: record.description ? String(record.description) : null,
        discount_type: discountType,
        discount_value: discountValue,
        min_purchase: toNumber(record.min_purchase),
        valid_days: toNumber(record.valid_days) ?? 30,
        promotion_id: record.promotion_id ? String(record.promotion_id) : null,
      }
    })
    .filter((entry): entry is VoucherTemplate => entry !== null)
}

export const addDays = (date: Date, days: number): Date => {
  const next = new Date(date.getTime())
  next.setDate(next.getDate() + days)
  return next
}

/**
 * Deterministic 5-char suffix derived from the seed, so the same seed always
 * produces the same code (safe to re-run) while different seeds differ.
 */
const codeSuffix = (seed: string): string => {
  let hash = 2166136261
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  return hash.toString(36).toUpperCase().padStart(5, "0").slice(-5)
}

/**
 * Builds a short, unique, human-friendly promo code, e.g. "NORD15-8F3K2".
 */
export const buildPromoCode = (
  discountType: VoucherDiscountType,
  discountValue: number,
  seed: string
): string => {
  const prefix =
    discountType === "free_shipping"
      ? "ONGKIR"
      : discountType === "percentage"
        ? `NORD${discountValue}`
        : `NORD${Math.round(discountValue / 1000)}K`

  return `${prefix}-${codeSuffix(seed)}`
}
