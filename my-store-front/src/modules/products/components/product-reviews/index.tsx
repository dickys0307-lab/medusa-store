"use client"

import { clx } from "@medusajs/ui"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { getProductReviews } from "@lib/data/reviews"
import {
  EMPTY_REVIEW_SUMMARY,
  REVIEW_SORT_LABEL,
  REVIEW_SORT_ORDER,
  formatReviewDate,
  getReviewerDisplayName,
  getReviewerInitials,
  type ProductReview,
  type ReviewSort,
  type ReviewSummary,
} from "@lib/util/review"

import StarRating from "@modules/products/components/star-rating"

const PAGE_SIZE = 10

const VerifiedIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="m5 12 5 5L20 7" />
  </svg>
)

const VerifiedBadge = () => (
  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#166534]">
    <VerifiedIcon />
    Pembelian Terverifikasi
  </span>
)

const ReviewSkeleton = () => (
  <div className="flex flex-col gap-5" data-testid="product-reviews-loading">
    <div className="brand-skeleton h-28 w-full rounded-2xl" />
    <div className="brand-skeleton h-24 w-full rounded-2xl" />
    <div className="brand-skeleton h-24 w-full rounded-2xl" />
  </div>
)

const DistributionRow = ({
  star,
  count,
  total,
}: {
  star: number
  count: number
  total: number
}) => {
  const percent = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div className="flex items-center gap-3" data-testid={`distribution-${star}`}>
      <span className="flex w-10 shrink-0 items-center gap-1 text-xs font-semibold text-[#5B7080]">
        {star}
        <svg
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="text-[#DBA12C]"
          aria-hidden
        >
          <path d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.563.563 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.344L11.48 3.5Z" />
        </svg>
      </span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF2F6]">
        <span
          className="block h-full rounded-full bg-[#DBA12C] transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="w-10 shrink-0 text-right text-xs tabular-nums text-[#5B7080]">
        {count}
      </span>
    </div>
  )
}

const ReviewCard = ({ review }: { review: ProductReview }) => {
  const displayName = getReviewerDisplayName(review.reviewer_name)
  const initials = getReviewerInitials(review.reviewer_name)

  return (
    <article
      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_20px_50px_-44px_rgba(15,59,89,0.5)]"
      data-testid="product-review-card"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF1F7] text-xs font-semibold text-[#0F3B59]">
          {initials}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-sm font-semibold text-[#0F3B59]">
              {displayName}
            </span>
            {review.is_verified_purchase && <VerifiedBadge />}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <StarRating value={review.rating} size="sm" />
            <span className="text-[11px] text-[#5B7080]">
              {formatReviewDate(review.created_at)}
            </span>
            {review.variant_title && (
              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#5B7080]">
                {review.variant_title}
              </span>
            )}
          </div>

          {review.title && (
            <h4 className="mt-3 text-sm font-semibold text-[#0F3B59]">
              {review.title}
            </h4>
          )}

          <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-[#5B7080]">
            {review.comment}
          </p>

          {review.admin_reply && (
            <div
              className="mt-4 rounded-xl border-l-2 border-[#0F3B59] bg-[#F8FAFC] px-4 py-3"
              data-testid="product-review-admin-reply"
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59]">
                Balasan Penjual
              </span>
              <p className="mt-1 whitespace-pre-line text-xs leading-5 text-[#5B7080]">
                {review.admin_reply}
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

type ProductReviewsProps = {
  productId: string
  className?: string
}

const ProductReviews = ({ productId, className }: ProductReviewsProps) => {
  const [sort, setSort] = useState<ReviewSort>("newest")
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [summary, setSummary] = useState<ReviewSummary>(EMPTY_REVIEW_SUMMARY)
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const requestId = useRef(0)

  const loadPage = useCallback(
    async (targetPage: number, replace: boolean, activeSort: ReviewSort) => {
      const current = ++requestId.current
      if (replace) {
        setLoading(true)
      } else {
        setLoadingMore(true)
      }
      setMessage(null)

      const result = await getProductReviews(productId, {
        sort: activeSort,
        page: targetPage,
        limit: PAGE_SIZE,
      })

      // Ignore stale responses from a superseded request.
      if (current !== requestId.current) {
        return
      }

      setSummary(result.summary ?? EMPTY_REVIEW_SUMMARY)
      setTotal(result.count)
      setHasMore(result.has_more)
      setPage(result.page)
      setReviews((prev) =>
        replace ? result.reviews : [...prev, ...result.reviews]
      )
      setMessage(result.message ?? null)
      setLoading(false)
      setLoadingMore(false)
    },
    [productId]
  )

  useEffect(() => {
    setReviews([])
    loadPage(1, true, sort)
  }, [productId, sort, loadPage])

  const distribution = summary.distribution ?? EMPTY_REVIEW_SUMMARY.distribution
  const average = summary.average_rating ?? 0
  const totalReviews = summary.total_reviews ?? total

  const sortTabs = useMemo(() => REVIEW_SORT_ORDER, [])

  if (loading && reviews.length === 0) {
    return (
      <div className={className} data-testid="product-reviews">
        <ReviewSkeleton />
      </div>
    )
  }

  return (
    <div className={clx("flex flex-col gap-8", className)} data-testid="product-reviews">
      <div className="flex flex-col gap-1">
        <span className="brand-eyebrow">Ulasan</span>
        <h2 className="text-xl font-semibold tracking-tight text-[#0F3B59] small:text-2xl">
          Ulasan &amp; Rating
        </h2>
      </div>

      {totalReviews > 0 ? (
        <div className="grid grid-cols-1 gap-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 small:grid-cols-[minmax(0,220px)_minmax(0,1fr)] small:items-center">
          <div className="flex flex-col items-center justify-center gap-1 border-b border-[#E2E8F0] pb-5 text-center small:border-b-0 small:border-r small:pb-0 small:pr-6">
            <span
              className="text-4xl font-semibold text-[#0F3B59]"
              data-testid="product-reviews-average"
            >
              {average.toFixed(1)}
            </span>
            <StarRating value={average} size="md" />
            <span className="text-xs text-[#5B7080]">
              {totalReviews} ulasan
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {[5, 4, 3, 2, 1].map((star) => (
              <DistributionRow
                key={star}
                star={star}
                count={distribution[star as 5 | 4 | 3 | 2 | 1] ?? 0}
                total={totalReviews}
              />
            ))}
          </div>
        </div>
      ) : null}

      {totalReviews > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {sortTabs.map((option) => {
            const active = sort === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => setSort(option)}
                className={clx(
                  "rounded-full border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors",
                  active
                    ? "border-[#0F3B59] bg-[#0F3B59] text-white"
                    : "border-[#E2E8F0] bg-white text-[#5B7080] hover:border-[#0F3B59] hover:text-[#0F3B59]"
                )}
                data-testid={`review-sort-${option}`}
              >
                {REVIEW_SORT_LABEL[option]}
              </button>
            )
          })}
        </div>
      )}

      {message && reviews.length === 0 && (
        <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-5 text-[#991B1B]">
          {message}
        </p>
      )}

      {reviews.length > 0 ? (
        <div className="flex flex-col gap-4">
          {reviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}

          {hasMore && (
            <button
              type="button"
              onClick={() => loadPage(page + 1, false, sort)}
              disabled={loadingMore}
              className="mx-auto mt-2 min-h-[44px] rounded-full border border-[#0F3B59]/25 bg-white px-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="review-load-more"
            >
              {loadingMore ? "Memuat…" : "Tampilkan Ulasan Lainnya"}
            </button>
          )}
        </div>
      ) : (
        totalReviews === 0 &&
        !message && (
          <div
            className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-6 py-12 text-center"
            data-testid="product-reviews-empty"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#DBA12C] shadow-sm">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M12 2 15.09 8.26 22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </span>
            <h3 className="text-sm font-semibold text-[#0F3B59]">
              Belum ada ulasan
            </h3>
            <p className="max-w-sm text-xs leading-5 text-[#5B7080]">
              Produk ini belum memiliki ulasan. Jadilah yang pertama berbagi
              pengalaman setelah pesananmu selesai.
            </p>
          </div>
        )
      )}
    </div>
  )
}

export default ProductReviews
