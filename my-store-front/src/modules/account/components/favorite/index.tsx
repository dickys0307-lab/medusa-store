"use client"

import { useEffect, useRef, useState } from "react"

import { BRAND_NAVY, BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"
import { getFavoriteProducts } from "@lib/data/favorites"
import { useWishlist } from "@lib/context/wishlist-context"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"
import type { CatalogProduct } from "@lib/util/catalog"
import Heart from "@modules/common/icons/heart"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductCard from "@modules/store/components/catalog/product-card"

/**
 * Renders the signed-in customer's wishlist. The list is filtered against the
 * shared wishlist state, so removing a favourite (via the card's red heart)
 * drops the item out immediately and keeps every other heart on the storefront
 * in sync.
 */
export default function FavoriteList({
  products: initialProducts,
  countryCode,
}: {
  products: CatalogProduct[]
  countryCode: string
}) {
  const { favoriteIds, isReady } = useWishlist()
  const t = useTranslations()
  const [products, setProducts] = useState(initialProducts)
  const [loading, setLoading] = useState(false)
  const lastKeyRef = useRef<string | null>(null)

  const wishlistKey = favoriteIds.join("\u0000")

  useEffect(() => {
    if (!isReady || lastKeyRef.current === wishlistKey) {
      return
    }

    lastKeyRef.current = wishlistKey

    if (!wishlistKey) {
      setProducts([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    void getFavoriteProducts({ ids: favoriteIds, countryCode })
      .then((next) => {
        if (!cancelled) {
          setProducts(next)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProducts([])
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [isReady, wishlistKey, favoriteIds, countryCode])

  // Filter against live context state so un-liking a card removes it from the
  // grid immediately, while the refreshed query fills in any newly liked item.
  const visibleProducts = products.filter((product) =>
    favoriteIds.includes(product.id)
  )

  if (visibleProducts.length === 0 && (!isReady || loading)) {
    return (
      <div className="flex flex-col gap-6">
        <FavoriteHeader count={0} />
        <div
          className="h-40 rounded-[26px] border"
          style={{ borderColor: BRAND_WARM_GRAY }}
          data-testid="favorite-loading"
        />
      </div>
    )
  }

  if (visibleProducts.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <FavoriteHeader count={0} />
        <div
          className="flex flex-col items-center gap-4 rounded-[26px] border px-6 py-16 text-center"
          style={{ borderColor: BRAND_WARM_GRAY }}
          data-testid="favorite-empty-state"
        >
          <span
            className="inline-flex h-12 w-12 items-center justify-center rounded-circle"
            style={{ backgroundColor: "#FDECEC", color: "#EF4444" }}
          >
            <Heart size={22} filled />
          </span>
          <p className="text-base font-semibold" style={{ color: BRAND_NAVY }}>
            {t.account.favoriteEmptyTitle}
          </p>
          <p className="max-w-md text-sm" style={{ color: BRAND_SLATE }}>
            {t.account.favoriteEmptyBody}
          </p>
          <LocalizedClientLink
            href="/store"
            className="rounded-circle px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: BRAND_NAVY }}
            data-testid="favorite-empty-cta"
          >
            {t.cart.emptyCta}
          </LocalizedClientLink>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6" data-testid="favorite-list">
      <FavoriteHeader count={visibleProducts.length} />

      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 xsmall:grid-cols-3 medium:grid-cols-4 xlarge:grid-cols-5">
        {visibleProducts.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} countryCode={countryCode} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function FavoriteHeader({ count }: { count: number }) {
  const t = useTranslations()
  return (
    <header className="flex flex-col gap-y-2">
      <span className="brand-eyebrow">{t.account.favorite}</span>
      <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
        {t.account.favoriteHeading}
      </h1>
      <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
        {count > 0
          ? format(t.account.favoriteCount, { count })
          : t.account.favoriteHint}
      </p>
    </header>
  )
}
