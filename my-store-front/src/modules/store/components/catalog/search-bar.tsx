"use client"

import { useEffect, useState } from "react"

import { BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"

import { CloseIcon, SearchIcon } from "./icons"

/**
 * Keyword search input with debounced, URL-synced updates, a clear button and
 * a subtle loading spinner while the query transition settles.
 */
export default function CatalogSearchBar({
  value,
  onSearch,
  pending,
  placeholder,
}: {
  value: string
  onSearch: (value: string) => void
  pending: boolean
  placeholder?: string
}) {
  const t = useTranslations()
  const resolvedPlaceholder = placeholder ?? t.store.searchLong
  const [draft, setDraft] = useState(value)

  // Keep the field in sync when the query is changed elsewhere (e.g. reset).
  useEffect(() => {
    setDraft(value)
  }, [value])

  // Debounce keystrokes into a single URL update to avoid history thrashing.
  useEffect(() => {
    if (draft.trim() === value.trim()) {
      return
    }

    const timer = setTimeout(() => onSearch(draft), 320)
    return () => clearTimeout(timer)
  }, [draft, value, onSearch])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    onSearch(draft)
  }

  const handleClear = () => {
    setDraft("")
    onSearch("")
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex-1" role="search">
      <span
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
        style={{ color: BRAND_NAVY }}
      >
        <SearchIcon />
      </span>

      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={resolvedPlaceholder}
        aria-label={t.common.searchProducts}
        className="h-12 w-full rounded-circle border bg-white pl-11 pr-24 text-sm text-black outline-none transition-colors placeholder:text-black/35 focus:border-[#0F3B59] focus:ring-4 focus:ring-[#0F3B59]/10"
        style={{ borderColor: BRAND_WARM_GRAY }}
      />

      {pending && (
        <span
          className="pointer-events-none absolute right-12 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-circle border-2 border-[#0F3B59]/20 border-t-[#0F3B59]"
          aria-hidden
        />
      )}

      {draft && (
        <button
          type="button"
          onClick={handleClear}
          aria-label={t.store.clearKeyword}
          className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-circle transition-colors hover:bg-[#0F3B59] hover:text-white"
          style={{ color: BRAND_NAVY }}
        >
          <CloseIcon />
        </button>
      )}
    </form>
  )
}
