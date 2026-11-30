"use client"

import { useState } from "react"
import Image from "next/image"
import { HttpTypes } from "@medusajs/types"

import PlaceholderImage from "@modules/common/icons/placeholder-image"
import { BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
}

/**
 * Product gallery: one medium-sized lead image plus a thumbnail rail so the
 * media never dominates the viewport the way a full-bleed stack did.
 */
const ImageGallery = ({ images }: ImageGalleryProps) => {
  const gallery = (images ?? []).filter((image) => !!image.url)
  const [activeIndex, setActiveIndex] = useState(0)

  if (!gallery.length) {
    return (
      <div
        className="mx-auto flex aspect-[4/5] w-full max-w-[520px] items-center justify-center rounded-[26px] border bg-[#F2F6FA]"
        style={{ borderColor: BRAND_WARM_GRAY }}
        data-testid="product-image-placeholder"
      >
        <PlaceholderImage size={32} />
      </div>
    )
  }

  const safeIndex = Math.min(activeIndex, gallery.length - 1)
  const active = gallery[safeIndex]

  const goTo = (index: number) => {
    setActiveIndex((index + gallery.length) % gallery.length)
  }

  return (
    <div className="flex flex-col-reverse items-center gap-3 small:flex-row small:items-start small:justify-center">
      {gallery.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 small:w-[72px] small:flex-col small:overflow-visible small:pb-0">
          {gallery.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`View image ${index + 1}`}
              aria-current={index === safeIndex}
              data-testid="product-image-thumbnail"
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border bg-white transition-all duration-200 hover:opacity-90 small:h-[72px] small:w-[72px]"
              style={{
                borderColor:
                  index === safeIndex ? BRAND_NAVY : BRAND_WARM_GRAY,
                boxShadow:
                  index === safeIndex
                    ? "0 0 0 2px rgba(219,161,44,0.35)"
                    : undefined,
              }}
            >
              <Image
                src={image.url!}
                alt=""
                fill
                sizes="72px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      <div
        className="group relative aspect-[4/5] w-full max-w-[520px] flex-1 overflow-hidden rounded-[26px] border bg-[#F2F6FA]"
        style={{ borderColor: BRAND_WARM_GRAY }}
        data-testid="product-image-main"
      >
        <Image
          src={active.url!}
          priority
          sizes="(max-width: 1024px) 100vw, 520px"
          alt="Product image"
          className="absolute inset-0 object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
          fill
        />

        {gallery.length > 1 && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-circle bg-white/85 px-2.5 py-1 text-[9px] font-semibold tracking-[0.12em] text-[#0F3B59] backdrop-blur">
            {safeIndex + 1} / {gallery.length}
          </span>
        )}

        {gallery.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(safeIndex - 1)}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-circle border bg-white/90 text-[#0F3B59] shadow-sm backdrop-blur transition-all hover:bg-[#0F3B59] hover:text-white"
              style={{ borderColor: BRAND_WARM_GRAY }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M12.5 5l-5 5 5 5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => goTo(safeIndex + 1)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-circle border bg-white/90 text-[#0F3B59] shadow-sm backdrop-blur transition-all hover:bg-[#0F3B59] hover:text-white"
              style={{ borderColor: BRAND_WARM_GRAY }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M7.5 5l5 5-5 5" />
              </svg>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default ImageGallery
