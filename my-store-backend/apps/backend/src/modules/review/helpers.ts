/**
 * Shared business rules for the Product Review module.
 *
 * Everything here is pure (no container / DB access) so it can be reused by the
 * store routes, the admin routes and the storefront without pulling in Medusa
 * services. The storefront keeps a mirror of the labels + limits in
 * `lib/util/review.ts`; the backend always re-validates.
 */

export const REVIEW_STATUSES = ["published", "pending_review", "hidden"] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

/** Default status for a review submitted from a verified completed order. */
export const DEFAULT_REVIEW_STATUS: ReviewStatus = "published"

export const REVIEW_SORTS = ["newest", "highest", "lowest"] as const
export type ReviewSort = (typeof REVIEW_SORTS)[number]

export const MIN_RATING = 1
export const MAX_RATING = 5
export const MIN_COMMENT_LENGTH = 10
export const MAX_COMMENT_LENGTH = 2000
export const MAX_TITLE_LENGTH = 120

export const isReviewStatus = (value: string): value is ReviewStatus =>
  (REVIEW_STATUSES as readonly string[]).includes(value)

export const isReviewSort = (value: string): value is ReviewSort =>
  (REVIEW_SORTS as readonly string[]).includes(value)

/** Normalises an incoming rating to a whole 1..5 value, or null when invalid. */
export const clampRating = (value: unknown): number | null => {
  const rating = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(rating)) {
    return null
  }
  const rounded = Math.round(rating)
  if (rounded < MIN_RATING || rounded > MAX_RATING) {
    return null
  }
  return rounded
}

export const sanitizeComment = (value: unknown): string =>
  typeof value === "string" ? value.trim() : ""

export const sanitizeTitle = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, MAX_TITLE_LENGTH) : null
}

/* -------------------------------------------------------------------------- */
/* Order inspection (verified-purchase eligibility)                           */
/* -------------------------------------------------------------------------- */

export type ReviewOrderItemLike = {
  id?: string | null
  product_id?: string | null
  variant_id?: string | null
  product_title?: string | null
  title?: string | null
  variant_title?: string | null
  thumbnail?: string | null
  quantity?: unknown
}

export type ReviewOrderLike = {
  id: string
  display_id?: string | number | null
  customer_id?: string | null
  status?: string | null
  fulfillment_status?: string | null
  items?: ReviewOrderItemLike[] | null
  customer?: {
    id?: string | null
    first_name?: string | null
    last_name?: string | null
    email?: string | null
  } | null
  fulfillments?: Array<{
    shipped_at?: string | null
    delivered_at?: string | null
  }> | null
}

const DELIVERED_FULFILLMENT_STATUSES = new Set([
  "delivered",
  "partially_delivered",
])

/**
 * An order is reviewable once it is "Selesai" for the customer — either the
 * order status is `completed` or the fulfillment has been delivered. Mirrors
 * `lib/util/order-status.ts` on the storefront.
 *
 * The raw `fulfillment_status` column can lag behind (or arrive empty from a
 * narrow order query), so we also fall back to the fulfillment records: a
 * fulfillment carrying `delivered_at` means the parcel was delivered and the
 * order is therefore reviewable.
 */
export const isOrderCompleted = (order: ReviewOrderLike): boolean => {
  if (order.status === "completed") {
    return true
  }

  if (
    Boolean(order.fulfillment_status) &&
    DELIVERED_FULFILLMENT_STATUSES.has(order.fulfillment_status as string)
  ) {
    return true
  }

  return (order.fulfillments ?? []).some((fulfillment) =>
    Boolean(fulfillment.delivered_at)
  )
}

/** Finds the purchased line item that matches a product id (if any). */
export const findOrderItemByProduct = (
  order: ReviewOrderLike,
  productId: string
): ReviewOrderItemLike | undefined =>
  (order.items ?? []).find((item) => item.product_id === productId)

export const getOrderItemTitle = (item: ReviewOrderItemLike): string =>
  (item.product_title || item.title || "Produk") as string

/** Human display name snapshot stored on the review row. */
export const buildReviewerName = (
  customer?: ReviewOrderLike["customer"]
): string => {
  const name = [customer?.first_name, customer?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()

  if (name) {
    return name
  }

  const email = (customer?.email ?? "").trim()
  if (email) {
    return email.split("@")[0]
  }

  return "Pelanggan Norda"
}

/* -------------------------------------------------------------------------- */
/* Rating aggregation                                                         */
/* -------------------------------------------------------------------------- */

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

export const EMPTY_REVIEW_SUMMARY: ReviewSummary = {
  average_rating: 0,
  total_reviews: 0,
  distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
}

/**
 * Computes the average rating (rounded to one decimal) plus the per-star
 * distribution over the provided reviews (expected: only visible/published).
 */
export const computeReviewSummary = (
  reviews: Array<{ rating: unknown }>
): ReviewSummary => {
  const distribution: ReviewRatingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  let sum = 0
  let count = 0

  for (const review of reviews) {
    const rating = clampRating(review.rating)
    if (rating == null) {
      continue
    }
    distribution[rating as 5 | 4 | 3 | 2 | 1] += 1
    sum += rating
    count += 1
  }

  if (count === 0) {
    return { ...EMPTY_REVIEW_SUMMARY, distribution: { ...distribution } }
  }

  const average = Math.round((sum / count) * 10) / 10

  return {
    average_rating: average,
    total_reviews: count,
    distribution,
  }
}

const toTime = (value?: string | Date | null): number => {
  if (!value) {
    return 0
  }
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : 0
}

const byNewest = (
  a: { created_at?: string | Date | null },
  b: { created_at?: string | Date | null }
): number => toTime(b.created_at) - toTime(a.created_at)

/** Sorts a list of reviews in place-safe fashion (returns a new array). */
export const sortReviews = <
  T extends { rating: number; created_at?: string | Date | null }
>(
  reviews: T[],
  sort: ReviewSort
): T[] => {
  const list = [...reviews]

  switch (sort) {
    case "highest":
      return list.sort(
        (a, b) => b.rating - a.rating || byNewest(a, b)
      )
    case "lowest":
      return list.sort((a, b) => a.rating - b.rating || byNewest(a, b))
    case "newest":
    default:
      return list.sort(byNewest)
  }
}
