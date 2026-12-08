"use client"

import { useParams, useRouter } from "next/navigation"
import { useState } from "react"

import { BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SearchIcon } from "@modules/store/components/catalog/icons"

/**
 * Global header search. On desktop it expands into a compact field; on smaller
 * screens it collapses to an icon that opens the dedicated /search page.
 */
export default function NavSearch() {
  const router = useRouter()
  const params = useParams<{ countryCode?: string }>()
  const countryCode = params?.countryCode
  const [value, setValue] = useState("")

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const q = value.trim()
    const target = countryCode ? `/${countryCode}/search` : "/search"
    router.push(q ? `${target}?q=${encodeURIComponent(q)}` : target)
  }

  return (
    <>
      <form onSubmit={handleSubmit} role="search" className="relative hidden medium:block">
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
          style={{ color: BRAND_NAVY }}
        >
          <SearchIcon size={15} />
        </span>
        <input
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Cari produk..."
          aria-label="Cari produk"
          className="h-9 w-[190px] rounded-circle border bg-white pl-9 pr-3 text-[12px] text-black outline-none transition-all duration-300 placeholder:text-black/35 focus:w-[240px] focus:border-[#0F3B59] focus:ring-2 focus:ring-[#0F3B59]/10"
          style={{ borderColor: BRAND_WARM_GRAY }}
        />
      </form>

      <LocalizedClientLink
        href="/search"
        aria-label="Cari produk"
        className="inline-flex items-center text-black transition-colors hover:text-[#0F3B59] medium:hidden"
      >
        <SearchIcon size={20} />
      </LocalizedClientLink>
    </>
  )
}
