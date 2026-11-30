"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"

export type HeroProduct = {
  id: string
  handle: string
  title: string
  image: string | null
  price: string | null
}

/** Two products per slide, sliding horizontally with a smooth transform. */
const PER_SLIDE = 2
const AUTOPLAY_MS = 6000

const ArrowLeft = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </svg>
)

const ArrowRight = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/**
 * Compact hero product carousel: shows a maximum of two product cards per row
 * and slides between them. All content comes from the live Medusa catalogue.
 */
export default function HeroProductSlider({
  products,
}: {
  products: HeroProduct[]
}) {
  const slides = useMemo(() => {
    const chunks: HeroProduct[][] = []
    for (let i = 0; i < products.length; i += PER_SLIDE) {
      chunks.push(products.slice(i, i + PER_SLIDE))
    }
    return chunks
  }, [products])

  const total = slides.length
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const goTo = useCallback(
    (next: number) => {
      if (total === 0) {
        return
      }
      setIndex(((next % total) + total) % total)
    },
    [total]
  )

  // Gentle autoplay so the row keeps drifting on its own, pausing on hover.
  useEffect(() => {
    if (total <= 1 || paused) {
      return
    }

    const timer = setInterval(
      () => setIndex((current) => (current + 1) % total),
      AUTOPLAY_MS
    )

    return () => clearInterval(timer)
  }, [total, paused])

  if (total === 0) {
    return null
  }

  return (
    <div
      className="flex w-full flex-col gap-y-4"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      data-testid="hero-product-slider"
    >
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((slide, slideIndex) => (
            <div key={slideIndex} className="w-full shrink-0">
              <ul className="grid grid-cols-2 gap-3.5">
                {slide.map((product) => (
                  <li key={product.id}>
                    <LocalizedClientLink
                      href={`/products/${product.handle}`}
                      className="group flex h-full flex-col overflow-hidden rounded-[16px] border bg-white shadow-[0_18px_40px_-32px_rgba(15,59,89,0.6)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_46px_-28px_rgba(15,59,89,0.5)]"
                      style={{ borderColor: BRAND_WARM_GRAY }}
                      data-testid="hero-product-card"
                    >
                      <span className="relative block overflow-hidden bg-[#F2F6FA]">
                        {product.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image}
                            alt={product.title}
                            loading="lazy"
                            className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <span className="flex aspect-square w-full items-center justify-center text-[9px] uppercase tracking-[0.24em]">
                            <span style={{ color: BRAND_SLATE }}>
                              No image
                            </span>
                          </span>
                        )}
                      </span>
                      <span className="flex flex-1 flex-col gap-y-0.5 p-2.5">
                        <span
                          className="line-clamp-2 text-[11px] font-semibold leading-snug"
                          style={{ color: BRAND_NAVY }}
                        >
                          {product.title}
                        </span>
                        {product.price && (
                          <span className="mt-auto pt-0.5 text-[11px] font-semibold text-black">
                            {product.price}
                          </span>
                        )}
                      </span>
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {total > 1 && (
        <div className="flex items-center justify-between gap-x-4">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label="Previous products"
            className="inline-flex h-8 w-8 items-center justify-center rounded-circle border bg-white transition-colors duration-200 hover:bg-[#0F3B59] hover:text-white"
            style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
            data-testid="hero-slider-prev"
          >
            <ArrowLeft />
          </button>

          <div className="flex items-center gap-x-2">
            {slides.map((_, dotIndex) => (
              <button
                key={dotIndex}
                type="button"
                onClick={() => goTo(dotIndex)}
                aria-label={`Go to product slide ${dotIndex + 1}`}
                aria-current={dotIndex === index}
                className="h-1.5 rounded-circle transition-all duration-300"
                style={{
                  width: dotIndex === index ? "20px" : "6px",
                  backgroundColor:
                    dotIndex === index ? BRAND_GOLD : `${BRAND_NAVY}33`,
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next products"
            className="inline-flex h-8 w-8 items-center justify-center rounded-circle border bg-white transition-colors duration-200 hover:bg-[#0F3B59] hover:text-white"
            style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
            data-testid="hero-slider-next"
          >
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  )
}
