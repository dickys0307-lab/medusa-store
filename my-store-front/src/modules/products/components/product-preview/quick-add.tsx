"use client"

import { useCallback, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@medusajs/ui"

import { addToCart } from "@lib/data/cart"
import CartIcon from "@modules/common/icons/cart"
import { BRAND_GOLD, BRAND_NAVY } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"

type AddToCartButtonProps = {
  variantId: string | null
  countryCode: string
  className?: string
  /** Slim treatment used by dense rails such as the Flash Sale slider. */
  compact?: boolean
}

type Status = "idle" | "adding" | "added"

const AddToCartButton = ({
  variantId,
  countryCode,
  className,
  compact = false,
}: AddToCartButtonProps) => {
  const [status, setStatus] = useState<Status>("idle")
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const router = useRouter()
  const t = useTranslations()

  const handleAdd = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      event.stopPropagation()

      if (!variantId || status !== "idle") {
        return
      }

      setStatus("adding")

      try {
        await addToCart({ variantId, quantity: 1, countryCode })

        // Confirm immediately so the card never feels blocked by the cart
        // re-render, then refresh the header badge in the background.
        setStatus("added")
        toast.success(t.product.added)
        router.refresh()

        if (resetTimer.current) {
          clearTimeout(resetTimer.current)
        }
        resetTimer.current = setTimeout(() => setStatus("idle"), 1600)
      } catch {
        setStatus("idle")
        toast.error(t.product.addError)
      }
    },
    [variantId, countryCode, router, status, t]
  )

  const isAdding = status === "adding"
  const isAdded = status === "added"

  return (
    <button
      type="button"
      onClick={handleAdd}
      disabled={!variantId || isAdding}
      aria-label={variantId ? t.product.quickAddAria : t.product.soldOut}
      aria-live="polite"
      data-testid="add-to-cart-button"
      className={`inline-flex ${
        compact
          ? "min-h-[34px] px-2.5 text-[8px]"
          : "min-h-[42px] px-3 text-[9px]"
      } w-full items-center justify-center gap-x-1.5 rounded-circle font-semibold uppercase tracking-[0.14em] text-white shadow-[0_10px_20px_-14px_rgba(15,59,89,0.8)] transition-all duration-300 hover:-translate-y-0.5 hover:opacity-95 hover:shadow-[0_14px_26px_-14px_rgba(15,59,89,0.8)] active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${
        className ?? ""
      }`}
      style={{
        backgroundColor: isAdded ? BRAND_GOLD : BRAND_NAVY,
        color: isAdded ? BRAND_NAVY : "#FFFFFF",
      }}
    >
      {isAdding ? (
        <span className="h-4 w-4 animate-spin rounded-circle border-2 border-white/40 border-t-white" />
      ) : isAdded ? (
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M4.5 10.5l3.5 3.5 7.5-8" />
        </svg>
      ) : (
        <CartIcon size={15} />
      )}
      {!variantId
        ? t.product.soldOut
        : isAdding
        ? t.product.adding
        : isAdded
        ? t.product.addedShort
        : t.product.quickAdd}
    </button>
  )
}

export default AddToCartButton
