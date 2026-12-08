"use client"

import { clx } from "@medusajs/ui"
import { useCallback, useRef, useState, type KeyboardEvent } from "react"

/**
 * Reusable star rating visuals.
 *
 * - `StarRating` (default export): read-only, supports fractional averages
 *   (e.g. 4.8) via a clipped gold overlay.
 * - `StarRatingInput`: accessible 1–5 picker (radio group) with hover preview
 *   and full keyboard support (arrows / Home / End / Space).
 */

const STAR_PATH =
  "M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.563.563 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.344L11.48 3.5Z"

const Star = ({
  size,
  className,
  filled = true,
}: {
  size: number
  className?: string
  filled?: boolean
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    <path d={STAR_PATH} />
  </svg>
)

export const STAR_SIZES = { sm: 14, md: 18, lg: 26 } as const

type StarSize = number | keyof typeof STAR_SIZES

const resolveSize = (size?: StarSize): number => {
  if (typeof size === "number") {
    return size
  }
  return STAR_SIZES[size ?? "md"]
}

export type StarRatingProps = {
  value: number
  size?: StarSize
  className?: string
  showValue?: boolean
}

/**
 * Read-only rating display. Renders a gold overlay clipped to the fractional
 * value on top of an outlined star row so 4.8 reads as almost five stars.
 */
const StarRating = ({
  value,
  size = "md",
  className,
  showValue = false,
}: StarRatingProps) => {
  const px = resolveSize(size)
  const clamped = Math.max(0, Math.min(5, Number.isFinite(value) ? value : 0))
  const percent = (clamped / 5) * 100

  return (
    <span
      className={clx("inline-flex items-center gap-1.5", className)}
      role="img"
      aria-label={`Rating ${clamped.toFixed(1)} dari 5`}
      data-testid="star-rating"
    >
      <span className="relative inline-flex" style={{ height: px }}>
        <span className="flex text-[#CBD5E1]">
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} size={px} filled={false} />
          ))}
        </span>
        <span
          className="absolute inset-y-0 left-0 flex overflow-hidden text-[#DBA12C]"
          style={{ width: `${percent}%` }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} size={px} className="shrink-0" />
          ))}
        </span>
      </span>
      {showValue && (
        <span className="text-sm font-semibold text-[#0F3B59]">
          {clamped.toFixed(1)}
        </span>
      )}
    </span>
  )
}

export type StarRatingInputProps = {
  value: number
  onChange: (value: number) => void
  size?: StarSize
  disabled?: boolean
  className?: string
  "aria-label"?: string
}

/**
 * Accessible 1–5 star picker. Implemented as a roving-focus radio group so it
 * works with Tab + Arrow keys and is announced correctly by screen readers.
 */
export const StarRatingInput = ({
  value,
  onChange,
  size = "lg",
  disabled = false,
  className,
  "aria-label": ariaLabel = "Pilih rating",
}: StarRatingInputProps) => {
  const px = resolveSize(size)
  const [hover, setHover] = useState<number | null>(null)
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const commit = useCallback(
    (next: number) => {
      if (disabled) {
        return
      }
      const clamped = Math.max(1, Math.min(5, next))
      onChange(clamped)
      refs.current[clamped - 1]?.focus()
    },
    [disabled, onChange]
  )

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        event.preventDefault()
        commit(value >= 5 ? 1 : value + 1)
        break
      case "ArrowLeft":
      case "ArrowDown":
        event.preventDefault()
        commit(value <= 1 ? 5 : value - 1)
        break
      case "Home":
        event.preventDefault()
        commit(1)
        break
      case "End":
        event.preventDefault()
        commit(5)
        break
      case " ":
      case "Enter":
        event.preventDefault()
        commit(index + 1)
        break
      default:
        break
    }
  }

  const display = hover ?? value

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={clx("inline-flex items-center gap-1", className)}
      onMouseLeave={() => setHover(null)}
      data-testid="star-rating-input"
    >
      {[1, 2, 3, 4, 5].map((star, index) => {
        const active = star <= display
        return (
          <button
            key={star}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} bintang`}
            tabIndex={value === star || (value === 0 && star === 1) ? 0 : -1}
            disabled={disabled}
            onMouseEnter={() => setHover(star)}
            onFocus={() => setHover(star)}
            onBlur={() => setHover(null)}
            onClick={() => commit(star)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={clx(
              "rounded-sm transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3B59] focus-visible:ring-offset-1",
              !disabled && "hover:scale-110",
              disabled && "cursor-not-allowed opacity-60"
            )}
            data-testid={`star-rating-star-${star}`}
          >
            <Star
              size={px}
              filled={active}
              className={active ? "text-[#DBA12C]" : "text-[#CBD5E1]"}
            />
          </button>
        )
      })}
    </div>
  )
}

export default StarRating
