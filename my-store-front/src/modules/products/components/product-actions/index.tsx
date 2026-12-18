"use client"

import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import { HttpTypes } from "@medusajs/types"
import { toast } from "@medusajs/ui"
import { BRAND_GOLD, BRAND_NAVY, BRAND_SLATE } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import FavoriteButton from "@modules/common/components/favorite-button"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"
import { useRouter } from "next/navigation"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt: any) => {
    acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const t = useTranslations()

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const countryCode = useParams().countryCode as string

  // If there is only 1 variant, preselect the options
  useEffect(() => {
    if (product.variants?.length === 1) {
      const variantOptions = optionsAsKeymap(product.variants[0].options)
      setOptions(variantOptions ?? {})
    }
  }, [product.variants])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    router.replace(pathname + "?" + params.toString())
  }, [selectedVariant, isValidVariant])

  // check if the selected variant is in stock
  const inStock = useMemo(() => {
    // If we don't manage inventory, we can always add to cart
    if (selectedVariant && !selectedVariant.manage_inventory) {
      return true
    }

    // If we allow back orders on the variant, we can add to cart
    if (selectedVariant?.allow_backorder) {
      return true
    }

    // If there is inventory available, we can add to cart
    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant?.inventory_quantity || 0) > 0
    ) {
      return true
    }

    // Otherwise, we can't add to cart
    return false
  }, [selectedVariant])

  const actionsRef = useRef<HTMLDivElement>(null)

  const inView = useIntersection(actionsRef, "0px")

  // add the selected variant to the cart
  const handleAddToCart = useCallback(async () => {
    if (!selectedVariant?.id || isAdding) return null

    setIsAdding(true)

    try {
      await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })

      // Show the success state right away, then refresh the header badge in
      // the background so the interaction never feels blocked.
      setAdded(true)
      toast.success(t.product.added)
      router.refresh()
      setTimeout(() => setAdded(false), 1600)
    } catch {
      toast.error(t.product.addError)
    } finally {
      setIsAdding(false)
    }
  }, [selectedVariant?.id, isAdding, countryCode, router, t])

  const hasMultipleVariants = (product.variants?.length ?? 0) > 1
  const canAdd =
    !!selectedVariant &&
    !!inStock &&
    !!isValidVariant &&
    !disabled &&
    !isAdding

  const actionLabel = !selectedVariant
    ? hasMultipleVariants
      ? t.product.selectOptions
      : t.product.unavailable
    : !inStock || !isValidVariant
    ? t.product.outOfStock
    : added
    ? t.product.added
    : t.product.addToCart

  return (
    <>
      <div className="flex flex-col gap-y-5" ref={actionsRef}>
        {hasMultipleVariants && (
          <div className="flex flex-col gap-y-5">
            {(product.options || []).map((option) => (
              <OptionSelect
                key={option.id}
                option={option}
                current={options[option.id]}
                updateOption={setOptionValue}
                title={option.title ?? ""}
                data-testid="product-options"
                disabled={!!disabled || isAdding}
              />
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_18px_40px_-38px_rgba(15,59,89,0.6)]">
          <ProductPrice product={product} variant={selectedVariant} />
          <div className="mt-2 flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-circle"
              style={{
                backgroundColor:
                  selectedVariant && inStock ? BRAND_GOLD : "#94A3B8",
              }}
              aria-hidden
            />
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.16em]"
              style={{ color: BRAND_SLATE }}
            >
              {selectedVariant
                ? inStock
                  ? t.product.inStockReady
                  : t.product.currentlyOutOfStock
                : t.product.chooseYourOptions}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!canAdd}
          aria-live="polite"
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border px-8 text-[11px] font-semibold uppercase tracking-[0.16em] transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          style={{
            backgroundColor: added ? BRAND_GOLD : BRAND_NAVY,
            borderColor: added ? BRAND_GOLD : BRAND_NAVY,
            color: added ? BRAND_NAVY : "#FFFFFF",
            boxShadow: "0 18px 32px -22px rgba(15,59,89,0.85)",
          }}
          data-testid="add-product-button"
        >
          {isAdding && (
            <span
              className="h-4 w-4 animate-spin rounded-circle border-2 border-white/40 border-t-white"
              aria-hidden
            />
          )}
          {actionLabel}
        </button>

        <FavoriteButton
          productId={product.id}
          variant="pill"
          size={16}
        />

        <div
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[9px] font-medium uppercase tracking-[0.14em]"
          style={{ color: BRAND_SLATE }}
        >
          <span>{t.product.nationwideShipping}</span>
          <span className="h-1 w-1 rounded-circle bg-[#DBA12C]" aria-hidden />
          <span>{t.product.securePayment}</span>
        </div>

        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show={!inView}
          optionsDisabled={!!disabled || isAdding}
        />
      </div>
    </>
  )
}
