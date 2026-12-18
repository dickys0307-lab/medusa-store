"use client"

import { clx } from "@medusajs/ui"
import type { MouseEvent } from "react"

import { BRAND_NAVY } from "@lib/brand"
import { useWishlist } from "@lib/context/wishlist-context"
import Heart from "@modules/common/icons/heart"

type FavoriteButtonProps = {
  productId: string
  /** "icon" = circular button for cards, "pill" = labelled button for product pages. */
  variant?: "icon" | "pill"
  size?: number
  className?: string
  /** Optional override for the pill label. */
  label?: string
}

/**
 * Toggles a product's favourite state. The heart turns red (`#EF4444`) when the
 * product is saved. Clicking never bubbles up, so the surrounding card link is
 * unaffected.
 */
const FavoriteButton = ({
  productId,
  variant = "icon",
  size = 18,
  className,
  label,
}: FavoriteButtonProps) => {
  const { isFavorite, toggleFavorite } = useWishlist()
  const active = isFavorite(productId)

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Prevent the parent card link from navigating when the heart is tapped.
    event.preventDefault()
    event.stopPropagation()
    toggleFavorite(productId)
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={active}
        className={clx(
          "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border px-8 text-[11px] font-semibold uppercase tracking-[0.16em] transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0",
          active
            ? "border-[#F5C2C2] bg-[#FDECEC] text-[#DC2626]"
            : "bg-white",
          className
        )}
        style={
          active
            ? undefined
            : { borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }
        }
        data-testid="product-favorite-button"
      >
        <Heart size={size} filled={active} color="currentColor" />
        {active ? label ?? "Tersimpan di Favorit" : label ?? "Simpan ke Favorit"}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      aria-label={active ? "Hapus dari favorit" : "Tambah ke favorit"}
      className={clx(
        "inline-flex h-8 w-8 items-center justify-center rounded-circle border border-[#E2E8F0] bg-white/90 shadow-sm backdrop-blur transition-all duration-300 hover:scale-105 hover:bg-white",
        className
      )}
      style={{ color: active ? "#EF4444" : BRAND_NAVY }}
      data-testid="product-favorite-button"
    >
      <Heart size={size} filled={active} color="currentColor" />
    </button>
  )
}

export default FavoriteButton
