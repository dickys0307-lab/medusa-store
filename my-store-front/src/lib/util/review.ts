/**
 * Presentation + business helpers for the customer-facing product reviews /
 * ratings (star rating after a completed order + verified review list on the
 * product detail page).
 *
 * The authoritative rules live server-side (Medusa `modules/review/helpers`).
 * This module mirrors the labels, limits and summary shape so the storefront
 * can render consistently — the backend always re-validates.
 */

export type ReviewStatus = "published" | "pending_review" | "hidden"

export type ReviewSort = "newest" | "highest" | "lowest"

export type ReviewRatingDistribution = {
  5: number
  4: number
  3: number
  2: number
  1: number
}

export type ReviewSummary = {
  average_rating: number
  total_reviews: number
  distribution: ReviewRatingDistribution
}

export type ProductReview = {
  id: string
  product_id: string
  variant_id: string | null
  customer_id: string
  order_id: string
  order_display_id: number | null
  rating: number
  title: string | null
  comment: string
  status: ReviewStatus
  is_verified_purchase: boolean
  reviewer_name: string | null
  variant_title: string | null
  admin_reply: string | null
  admin_replied_at: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export type ReviewEligibilityItem = {
  product_id: string
  variant_id: string | null
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  review: ProductReview | null
}

export type OrderReviewState = {
  order_id: string
  is_completed: boolean
  order_status: string | null
  fulfillment_status: string | null
  items: ReviewEligibilityItem[]
}

/* -------------------------------------------------------------------------- */
/* Limits (mirrored from the backend)                                         */
/* -------------------------------------------------------------------------- */

export const MIN_COMMENT_LENGTH = 10
export const MAX_COMMENT_LENGTH = 2000
export const MAX_TITLE_LENGTH = 120

export const EMPTY_REVIEW_SUMMARY: ReviewSummary = {
  average_rating: 0,
  total_reviews: 0,
  distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
}

/* -------------------------------------------------------------------------- */
/* Labels                                                                     */
/* -------------------------------------------------------------------------- */

export const REVIEW_SORT_LABEL: Record<ReviewSort, string> = {
  newest: "Terbaru",
  highest: "Rating Tertinggi",
  lowest: "Rating Terendah",
}

export const REVIEW_SORT_ORDER: ReviewSort[] = ["newest", "highest", "lowest"]

/** Friendly descriptor shown next to a star rating. */
export const getRatingLabel = (rating: number): string => {
  const rounded = Math.round(rating)
  switch (rounded) {
    case 5:
      return "Sangat Puas"
    case 4:
      return "Puas"
    case 3:
      return "Cukup"
    case 2:
      return "Kurang"
    case 1:
      return "Sangat Kurang"
    default:
      return ""
  }
}

/* -------------------------------------------------------------------------- */
/* Formatting + identity                                                      */
/* -------------------------------------------------------------------------- */

/** Short, readable date such as "3 Des 2026". */
export const formatReviewDate = (value?: string | Date | null): string => {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

/** Two-letter initials for the reviewer avatar. */
export const getReviewerInitials = (name?: string | null): string => {
  const clean = (name ?? "").trim()
  if (!clean) {
    return "N"
  }

  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/**
 * Privacy-friendly display name: keeps the first name whole and reduces any
 * following names to an initial (e.g. "Budi Santoso" -> "Budi S.").
 */
export const getReviewerDisplayName = (name?: string | null): string => {
  const clean = (name ?? "").trim()
  if (!clean) {
    return "Pelanggan Norda"
  }

  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0]
  }

  const lastNameInitial = parts[parts.length - 1][0]
  return `${parts.slice(0, -1).join(" ")} ${lastNameInitial}.`
}

/* -------------------------------------------------------------------------- */
/* Eligibility helpers                                                        */
/* -------------------------------------------------------------------------- */

export const countReviewedItems = (state: OrderReviewState | null): number =>
  (state?.items ?? []).filter((item) => item.review).length
