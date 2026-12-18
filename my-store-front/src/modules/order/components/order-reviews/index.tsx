"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useEffect, useMemo, useState } from "react"

import { getOrderReviewState } from "@lib/data/reviews"
import { format, useTranslations } from "@lib/context/locale-context"
import { isOrderReviewable } from "@lib/util/order-status"
import {
  countReviewedItems,
  type OrderReviewState,
  type ProductReview,
  type ReviewEligibilityItem,
} from "@lib/util/review"

import Thumbnail from "@modules/products/components/thumbnail"
import StarRating from "@modules/products/components/star-rating"

import ReviewForm from "./review-form"

type OrderReviewsProps = {
  order: HttpTypes.StoreOrder
}

const StarIcon = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    <path d="M12 2 15.09 8.26 22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </svg>
)

const PanelSkeleton = () => (
  <div className="flex flex-col gap-4" data-testid="order-reviews-loading">
    <div className="brand-skeleton h-5 w-1/3" />
    <div className="brand-skeleton h-16 w-full rounded-xl" />
    <div className="brand-skeleton h-16 w-full rounded-xl" />
  </div>
)

/** Dedupe line items that share a product (reviews are keyed per product). */
const dedupeByProduct = (
  items: ReviewEligibilityItem[]
): ReviewEligibilityItem[] => {
  const seen = new Set<string>()
  const result: ReviewEligibilityItem[] = []
  for (const item of items) {
    if (!item.product_id || seen.has(item.product_id)) {
      continue
    }
    seen.add(item.product_id)
    result.push(item)
  }
  return result
}

/**
 * Builds eligibility items straight from the order snapshot so the review list
 * can still render when the backend eligibility call fails or is slow. Existing
 * reviews are merged in later from the (authoritative) backend state.
 */
const buildItemsFromOrder = (
  order: HttpTypes.StoreOrder,
  fallbackTitle: string
): ReviewEligibilityItem[] =>
  (order.items ?? [])
    .filter((item) => Boolean(item.product_id))
    .map((item) => ({
      product_id: item.product_id as string,
      variant_id: item.variant_id ?? null,
      title: item.product_title ?? item.title ?? fallbackTitle,
      variant_title: item.variant_title ?? null,
      thumbnail: item.thumbnail ?? null,
      quantity: Number(item.quantity ?? 0),
      review: null,
    }))

const OrderReviews = ({ order }: OrderReviewsProps) => {
  const t = useTranslations()
  const [state, setState] = useState<OrderReviewState | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [activeItem, setActiveItem] = useState<ReviewEligibilityItem | null>(
    null
  )

  useEffect(() => {
    let mounted = true
    setLoading(true)

    getOrderReviewState(order.id).then((result) => {
      if (!mounted) {
        return
      }
      setState(result.state)
      setMessage(result.message ?? null)
      setLoading(false)
    })

    return () => {
      mounted = false
    }
  }, [order.id])

  const fallbackItems = useMemo(
    () => buildItemsFromOrder(order, t.order.productFallback),
    [order, t.order.productFallback]
  )

  const items = useMemo(
    () => dedupeByProduct(state?.items?.length ? state.items : fallbackItems),
    [state?.items, fallbackItems]
  )

  const reviewedCount = countReviewedItems(state)
  // Mirror the order header / list badge: the section unlocks as soon as the
  // order reads as "Selesai" locally, even if the backend flag lags behind.
  const isCompleted = Boolean(state?.is_completed) || isOrderReviewable(order)

  const handleSubmitted = (review: ProductReview) => {
    setState((prev) => {
      if (!prev) {
        return prev
      }
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.product_id === review.product_id
            ? { ...item, review }
            : item
        ),
      }
    })
    setActiveItem(null)
  }

  return (
    <section className="brand-card" data-testid="order-reviews-section">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="brand-eyebrow">{t.order.reviewsEyebrow}</span>
          <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
            {t.order.productReviews}
          </h2>
        </div>
        {isCompleted && items.length > 0 && (
          <span className="brand-badge-navy shrink-0">
            {format(t.order.reviewedCount, {
              done: reviewedCount,
              total: items.length,
            })}
          </span>
        )}
      </div>

      {loading ? (
        <div className="mt-5">
          <PanelSkeleton />
        </div>
      ) : !isCompleted && message && !state ? (
        <p className="mt-4 rounded-xl bg-[#F8FAFC] px-4 py-3 text-xs leading-5 text-[#5B7080]">
          {message}
        </p>
      ) : !isCompleted ? (
        <div
          className="mt-4 flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4"
          data-testid="order-reviews-locked"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF1F7] text-[#0F3B59]">
            <StarIcon />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#0F3B59]">
              {t.order.reviewsLockedTitle}
            </p>
            <p className="mt-1 text-xs leading-5 text-[#5B7080]">
              {t.order.reviewsLockedBody}
            </p>
          </div>
        </div>
      ) : (
        <ul className="mt-5 flex flex-col divide-y divide-[#E2E8F0]">
          {items.map((item) => {
            const review = item.review
            return (
              <li
                key={item.product_id}
                className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                data-testid={`order-review-item-${item.product_id}`}
              >
                <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                  <Thumbnail thumbnail={item.thumbnail} size="full" />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-sm font-semibold text-[#0F3B59]">
                    {item.title}
                  </span>
                  {item.variant_title && (
                    <span className="truncate text-xs text-[#5B7080]">
                      {item.variant_title}
                    </span>
                  )}

                  {review ? (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <StarRating value={review.rating} size="sm" />
                      <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#166534]">
                        {t.order.alreadyReviewed}
                      </span>
                    </div>
                  ) : (
                    <span className="mt-1 w-fit rounded-full bg-[#FDF3DE] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8A6414]">
                      {t.order.notReviewed}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveItem(item)}
                  className={clx(
                    "shrink-0 self-center rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
                    review
                      ? "border-[#0F3B59]/25 bg-white text-[#0F3B59] hover:border-[#0F3B59]"
                      : "border-[#0F3B59] bg-[#0F3B59] text-white hover:bg-[#0B2E45]"
                  )}
                  data-testid={`write-review-${item.product_id}`}
                >
                  {review ? t.order.editReview : t.order.writeReviewCta}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {activeItem && (
        <ReviewForm
          orderId={order.id}
          item={activeItem}
          onClose={() => setActiveItem(null)}
          onSubmitted={handleSubmitted}
        />
      )}
    </section>
  )
}

export default OrderReviews
