"use client"

import { clx } from "@medusajs/ui"
import { useState } from "react"

import { submitOrderReview } from "@lib/data/reviews"
import { format, useTranslations } from "@lib/context/locale-context"
import {
  MAX_COMMENT_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_COMMENT_LENGTH,
  getRatingLabel,
  type ProductReview,
  type ReviewEligibilityItem,
} from "@lib/util/review"

import { StarRatingInput } from "@modules/products/components/star-rating"

type ReviewFormProps = {
  orderId: string
  item: ReviewEligibilityItem
  onClose: () => void
  onSubmitted: (review: ProductReview) => void
}

const CloseIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)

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

const ReviewForm = ({ orderId, item, onClose, onSubmitted }: ReviewFormProps) => {
  const t = useTranslations()
  const existing = item.review
  const [rating, setRating] = useState<number>(existing?.rating ?? 0)
  const [title, setTitle] = useState<string>(existing?.title ?? "")
  const [comment, setComment] = useState<string>(existing?.comment ?? "")
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isEdit = Boolean(existing)

  const validate = (): string | null => {
    if (rating < 1) {
      return t.order.chooseRatingFirst
    }
    const trimmed = comment.trim()
    if (trimmed.length < MIN_COMMENT_LENGTH) {
      return format(t.order.commentMin, { count: MIN_COMMENT_LENGTH })
    }
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      return format(t.order.commentMax, { count: MAX_COMMENT_LENGTH })
    }
    return null
  }

  const handleSubmit = async () => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    setError(null)

    const result = await submitOrderReview(orderId, {
      product_id: item.product_id,
      variant_id: item.variant_id ?? undefined,
      rating,
      title: title.trim() || undefined,
      comment: comment.trim(),
    })

    if (result.success) {
      onSubmitted(result.review)
      return
    }

    setSubmitting(false)
    setError(result.error)
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[#0F3B59]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.order.reviewFormAria}
      data-testid="review-form-overlay"
    >
      <div className="my-4 w-full max-w-xl rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_40px_90px_-40px_rgba(15,59,89,0.6)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5">
          <div className="min-w-0">
            <span className="brand-eyebrow">{t.order.productReviews}</span>
            <h2 className="mt-1 truncate text-lg font-semibold text-[#0F3B59]">
              {isEdit ? t.order.editReview : t.order.writeReviewCta}
            </h2>
            <p className="mt-1 truncate text-xs text-[#5B7080]">
              {item.title}
              {item.variant_title ? ` · ${item.variant_title}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] text-[#5B7080] transition-colors hover:border-[#0F3B59] hover:text-[#0F3B59]"
            aria-label={t.common.close}
            data-testid="review-form-close"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex max-h-[68vh] flex-col gap-6 overflow-y-auto px-6 py-6">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#166534]">
            <VerifiedIcon />
            {t.order.verifiedPurchase}
          </span>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {t.order.reviewStepRating}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <StarRatingInput
                value={rating}
                onChange={(next) => {
                  setRating(next)
                  setError(null)
                }}
                disabled={submitting}
              />
              {rating > 0 && (
                <span className="text-sm font-semibold text-[#0F3B59]">
                  {getRatingLabel(rating)}
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {t.order.reviewStepSummary}{" "}
              <span className="normal-case text-[#94A3B8]">({t.common.optional})</span>
            </p>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              placeholder={t.order.summaryPlaceholder}
              className="mt-3 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-[#0F3B59] transition-colors placeholder:text-[#94A3B8] focus:border-[#0F3B59] focus:outline-none focus:ring-1 focus:ring-[#0F3B59]"
              data-testid="review-form-title"
            />
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {t.order.reviewStepBody}
            </p>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={MAX_COMMENT_LENGTH}
              rows={5}
              placeholder={t.order.reviewPlaceholder}
              className="mt-3 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm leading-6 text-[#0F3B59] transition-colors placeholder:text-[#94A3B8] focus:border-[#0F3B59] focus:outline-none focus:ring-1 focus:ring-[#0F3B59]"
              data-testid="review-form-comment"
            />
            <span className="mt-1 block self-end text-right text-[10px] text-[#94A3B8]">
              {comment.length}/{MAX_COMMENT_LENGTH}
            </span>
          </div>

          {error && (
            <div
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-5 text-[#991B1B]"
              data-testid="review-form-error"
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E2E8F0] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-full border border-[#E2E8F0] bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B7080] transition-colors hover:border-[#0F3B59] hover:text-[#0F3B59]"
            data-testid="review-form-cancel"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className={clx(
              "min-h-[44px] rounded-full bg-[#0F3B59] px-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0B2E45]",
              submitting && "cursor-not-allowed bg-[#0F3B59]/40"
            )}
            data-testid="review-form-submit"
          >
            {submitting ? t.order.submitting : isEdit ? t.order.updateReview : t.order.submitReview}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ReviewForm
