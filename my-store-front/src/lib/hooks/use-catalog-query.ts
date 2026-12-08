"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useMemo, useTransition } from "react"

import {
  parseCatalogQuery,
  serializeCatalogQuery,
  type CatalogQuery,
} from "@lib/util/catalog"

type SetQueryOptions = {
  /** Reset back to the first grid page. Defaults to true. */
  resetPage?: boolean
}

/**
 * Reads the catalog query from the URL and writes it back with instant
 * client-side navigation. Every filter / sort change is mirrored in the query
 * string so shareable links, refresh and back/forward all keep working, while
 * `useTransition` exposes a `isPending` flag for a smooth progress indicator.
 */
export const useCatalogQuery = () => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const query = useMemo(() => parseCatalogQuery(searchParams), [searchParams])

  const setQuery = useCallback(
    (patch: Partial<CatalogQuery>, options: SetQueryOptions = {}) => {
      const { resetPage = true } = options
      const next: CatalogQuery = { ...query, ...patch }

      if (resetPage) {
        next.page = 1
      }

      const qs = serializeCatalogQuery(next)
      const url = qs ? `${pathname}?${qs}` : pathname

      startTransition(() => {
        router.replace(url, { scroll: false })
      })
    },
    [pathname, query, router]
  )

  const resetQuery = useCallback(() => {
    startTransition(() => {
      router.replace(pathname, { scroll: false })
    })
  }, [pathname, router])

  return { query, setQuery, resetQuery, isPending }
}
