"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"

/**
 * Horizontal rail for the Flash Sale products.
 *
 * The server component renders each `ProductPreview` and passes it in as
 * `children`, so the cards keep all of their server-side data (live ribbons,
 * region prices) while this thin client wrapper only owns the scroll behaviour:
 * a swipeable track plus clean prev/next controls that hide themselves when
 * there is nothing left to scroll. Products never wrap onto a second row.
 */
export default function FlashSaleTrack({
  children,
}: {
  children: React.ReactNode
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const sync = useCallback(() => {
    const el = scrollerRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanPrev(el.scrollLeft > 4)
    setCanNext(maxScroll > 4 && el.scrollLeft < maxScroll - 4)
  }, [])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return

    sync()

    el.addEventListener("scroll", sync, { passive: true })
    window.addEventListener("resize", sync)

    return () => {
      el.removeEventListener("scroll", sync)
      window.removeEventListener("resize", sync)
    }
  }, [sync])

  const slide = useCallback((direction: -1 | 1) => {
    const el = scrollerRef.current
    if (!el) return
    const amount = Math.max(el.clientWidth * 0.8, 220)
    el.scrollBy({ left: direction * amount, behavior: "smooth" })
  }, [])

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        className="no-scrollbar flex snap-x snap-proximity gap-3 overflow-x-auto scroll-smooth px-4 pb-1 pt-4 small:gap-3.5 small:px-5 small:pt-5"
      >
        {children}
      </div>

      {canPrev && (
        <button
          type="button"
          onClick={() => slide(-1)}
          aria-label="Lihat produk sebelumnya"
          className="absolute left-1 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-circle border bg-white/95 shadow-[0_10px_24px_-14px_rgba(15,59,89,0.7)] backdrop-blur transition-transform duration-200 hover:-translate-y-1/2 hover:scale-105 small:flex"
          style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
        >
          <Chevron direction="left" />
        </button>
      )}

      {canNext && (
        <button
          type="button"
          onClick={() => slide(1)}
          aria-label="Lihat produk berikutnya"
          className="absolute right-1 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-circle border bg-white/95 shadow-[0_10px_24px_-14px_rgba(15,59,89,0.7)] backdrop-blur transition-transform duration-200 hover:-translate-y-1/2 hover:scale-105 small:flex"
          style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
        >
          <Chevron direction="right" />
        </button>
      )}
    </div>
  )
}

const Chevron = ({ direction }: { direction: "left" | "right" }) => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {direction === "left" ? (
      <path d="M15 6 9 12l6 6" />
    ) : (
      <path d="M9 6l6 6-6 6" />
    )}
  </svg>
)
