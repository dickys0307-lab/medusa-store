"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { getFavoriteIds, saveFavoriteIds } from "@lib/data/favorites"

/** Browser key that mirrors the wishlist so guests and first paint stay instant. */
const STORAGE_KEY = "norda:favorites"

type WishlistContextValue = {
  favoriteIds: string[]
  isFavorite: (productId: string) => boolean
  toggleFavorite: (productId: string) => void
  removeFavorite: (productId: string) => void
  /** True once the wishlist has been reconciled with the server (or attempted). */
  isReady: boolean
}

/**
 * Safe default so any component that renders outside the provider (or before
 * hydration) never throws — the wishlist simply reads as empty.
 */
const WishlistContext = createContext<WishlistContextValue>({
  favoriteIds: [],
  isFavorite: () => false,
  toggleFavorite: () => {},
  removeFavorite: () => {},
  isReady: false,
})

export const useWishlist = () => useContext(WishlistContext)

const readLocalFavorites = (): string[] => {
  if (typeof window === "undefined") {
    return []
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? Array.from(
          new Set(parsed.map((entry) => String(entry)).filter(Boolean))
        )
      : []
  } catch {
    return []
  }
}

const writeLocalFavorites = (ids: string[]) => {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage might be disabled/full; the server copy still holds the data.
  }
}

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index])

/**
 * Holds the customer's favourite product ids for the whole storefront.
 *
 * Hydration strategy:
 *  1. Read the browser copy immediately so guests and returning visitors see
 *     the correct heart state without waiting on the network.
 *  2. For signed-in customers, reconcile with `customer.metadata` and merge in
 *     any guest picks — saving the union back so favourites follow the account.
 *
 * Every toggle updates state + localStorage instantly, then persists to the
 * backend in the background (never blocking the UI).
 */
export default function WishlistProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [isReady, setIsReady] = useState(false)
  const idsRef = useRef<string[]>([])
  const changedRef = useRef(false)

  useEffect(() => {
    idsRef.current = favoriteIds
  }, [favoriteIds])

  useEffect(() => {
    let cancelled = false
    const local = readLocalFavorites()
    idsRef.current = local
    setFavoriteIds(local)

    const sync = async () => {
      try {
        const { authenticated, ids } = await getFavoriteIds()
        if (cancelled || !authenticated) {
          return
        }

        // A click may have happened before the metadata response arrived. In
        // that case the newest local intent wins and is written back below.
        const current = idsRef.current
        const merged = changedRef.current
          ? current
          : Array.from(new Set([...ids, ...current]))

        if (!sameIds(merged, current)) {
          idsRef.current = merged
          setFavoriteIds(merged)
        }

        writeLocalFavorites(merged)
        await saveFavoriteIds(merged)
      } catch {
        // Network / auth hiccups must never block the UI; local state stands.
      } finally {
        if (!cancelled) {
          setIsReady(true)
        }
      }
    }

    void sync()

    return () => {
      cancelled = true
    }
  }, [])

  const persist = useCallback((next: string[]) => {
    writeLocalFavorites(next)
    void saveFavoriteIds(next).catch(() => null)
  }, [])

  const applyChange = useCallback(
    (next: string[]) => {
      changedRef.current = true
      idsRef.current = next
      setFavoriteIds(next)
      persist(next)
    },
    [persist]
  )

  const toggleFavorite = useCallback(
    (productId: string) => {
      if (!productId) {
        return
      }

      const current = idsRef.current
      const next = current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId]

      applyChange(next)
    },
    [applyChange]
  )

  const removeFavorite = useCallback(
    (productId: string) => {
      if (!productId) {
        return
      }

      const current = idsRef.current
      if (!current.includes(productId)) {
        return
      }

      applyChange(current.filter((id) => id !== productId))
    },
    [applyChange]
  )

  const value = useMemo<WishlistContextValue>(
    () => ({
      favoriteIds,
      isFavorite: (productId: string) => favoriteIds.includes(productId),
      toggleFavorite,
      removeFavorite,
      isReady,
    }),
    [favoriteIds, toggleFavorite, removeFavorite, isReady]
  )

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  )
}
