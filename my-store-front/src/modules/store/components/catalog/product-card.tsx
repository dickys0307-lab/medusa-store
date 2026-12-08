"use client"

import Image from "next/image"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import AddToCartButton from "@modules/products/components/product-preview/quick-add"
import {
  BRAND_GOLD,
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SAND,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"
import type { CatalogProduct } from "@lib/util/catalog"

import { ArrowRightIcon, ImagePlaceholderIcon } from "./icons"

export default function ProductCard({
  product,
  countryCode,
}: {
  product: CatalogProduct
  countryCode: string
}) {
  const badge = !product.inStock
    ? { label: "Habis", background: BRAND_WARM_GRAY, color: BRAND_SLATE }
    : product.onSale
    ? { label: "Sale", background: BRAND_GOLD, color: BRAND_NAVY }
    : product.isNew
    ? { label: "New", background: BRAND_NAVY, color: "#FFFFFF" }
    : null

  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-[20px] border bg-white transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_28px_54px_-32px_rgba(15,59,89,0.55)]"
      style={{ borderColor: BRAND_WARM_GRAY }}
      data-testid="catalog-product-card"
    >
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        aria-label={product.title}
        className="absolute inset-0 z-0"
      />

      <div className="pointer-events-none relative z-0 aspect-[4/5] overflow-hidden bg-[#F2F6FA]">
        {product.thumbnail ? (
          <Image
            src={product.thumbnail}
            alt={product.title}
            fill
            sizes="(max-width: 512px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[#94A3B8]">
            <ImagePlaceholderIcon />
          </div>
        )}

        {product.hoverImage && product.hoverImage !== product.thumbnail && (
          <Image
            src={product.hoverImage}
            alt=""
            aria-hidden
            fill
            sizes="(max-width: 512px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover object-center opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
          />
        )}

        {badge && (
          <span
            className="absolute left-3 top-3 rounded-circle px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.16em] shadow-sm"
            style={{ backgroundColor: badge.background, color: badge.color }}
          >
            {badge.label}
          </span>
        )}

        {!product.inStock && (
          <span className="absolute inset-0 bg-white/55 backdrop-blur-[1px]" aria-hidden />
        )}

        <span
          className="absolute right-3 top-3 inline-flex h-8 w-8 translate-y-1 items-center justify-center rounded-circle bg-white/90 opacity-0 shadow-sm backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
          style={{ color: BRAND_NAVY }}
          aria-hidden
        >
          <ArrowRightIcon />
        </span>
      </div>

      <div className="pointer-events-none relative z-0 flex flex-1 flex-col gap-y-1.5 p-4">
        {product.collectionTitle && (
          <span
            className="text-[8px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: BRAND_GOLD }}
          >
            {product.collectionTitle}
          </span>
        )}

        <p
          className="line-clamp-2 min-h-[2.4em] text-[13px] font-semibold leading-snug"
          style={{ color: BRAND_NAVY }}
          title={product.title}
        >
          {product.title}
        </p>

        {product.categoryNames.length > 0 && (
          <span className="line-clamp-1 text-[10px]" style={{ color: BRAND_SLATE }}>
            {product.categoryNames.slice(0, 2).join(" · ")}
          </span>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="flex flex-col">
            {product.originalPriceLabel && (
              <span className="text-[10px] line-through text-black/40">
                {product.originalPriceLabel}
              </span>
            )}
            <span className="text-sm font-semibold" style={{ color: BRAND_NAVY }}>
              {product.priceLabel ?? "Harga belum tersedia"}
            </span>
          </div>

          <span
            className="shrink-0 rounded-circle px-2 py-1 text-[8px] font-medium uppercase tracking-[0.14em]"
            style={{
              backgroundColor: product.inStock ? BRAND_SAND : BRAND_MIST,
              color: product.inStock ? "#5E4513" : BRAND_SLATE,
            }}
          >
            {product.inStock ? "Ready" : "Habis"}
          </span>
        </div>
      </div>

      <div className="relative z-10 px-4 pb-4">
        <AddToCartButton
          variantId={product.inStock ? product.variantId : null}
          countryCode={countryCode}
        />
      </div>
    </article>
  )
}
