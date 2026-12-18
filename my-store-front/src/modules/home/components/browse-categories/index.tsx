import React from "react"

import { listCategories } from "@lib/data/categories"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SAND,
  BRAND_SLATE,
} from "@lib/brand"
import type { Messages } from "@lib/i18n/messages/en"
import { getServerTranslations } from "@lib/i18n/server"

/**
 * Line-art icons, one per canonical category type. The tile grid is always
 * filled with six entries so the desktop layout stays balanced.
 */
const ICON_SHIRT = (
  <path
    d="M9 3 5 5l1.6 3.8L9 7.8V21h6V7.8l2.4 1L19 5l-4-2-3 2-3-2Z"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

const ICON_SWEATSHIRT = (
  <g
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 3 5 5l1.6 3.8L9 7.8V21h6V7.8l2.4 1L19 5l-4-2-3 2-3-2Z" />
    <path d="M9 3c0 1.9 1.3 3.3 3 3.3S15 4.9 15 3" />
    <path d="M9 17.5h6" />
  </g>
)

const ICON_PANTS = (
  <path
    d="M7 3h10l1 6-1 12h-3.4L12 11.5 10.4 21H7L6 9l1-6Z"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

const ICON_OUTERWEAR = (
  <g
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 3 5 5l1 5 2-1v12h8V9l2 1 1-5-4-2-3 2-3-2Z" />
    <path d="M12 7v14" />
  </g>
)

const ICON_ACCESSORIES = (
  <g
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M6 8h12l1 12H5L6 8Z" />
    <path d="M9 8a3 3 0 0 1 6 0" />
  </g>
)

const ICON_MERCH = (
  <path
    d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

// Canonical tile set. `match` keywords link a backend category to the icon that
// best represents its contents; `key` maps the tile to a localised label.
const CANONICAL: {
  key: keyof Messages["home"]
  match: string[]
  icon: React.ReactNode
}[] = [
  {
    key: "categoryShirts",
    match: ["shirt", "tee", "top", "blouse"],
    icon: ICON_SHIRT,
  },
  {
    key: "categorySweatshirts",
    match: ["sweat", "hood", "knit", "jumper", "cardigan"],
    icon: ICON_SWEATSHIRT,
  },
  {
    key: "categoryPants",
    match: ["pant", "trouser", "denim", "jean", "short"],
    icon: ICON_PANTS,
  },
  {
    key: "categoryOuterwear",
    match: ["outer", "jacket", "coat", "parka", "blazer"],
    icon: ICON_OUTERWEAR,
  },
  {
    key: "categoryAccessories",
    match: ["accessor", "bag", "cap", "hat", "belt", "sock", "scarf"],
    icon: ICON_ACCESSORIES,
  },
  {
    key: "categoryMerch",
    match: ["merch", "gift", "mug", "sticker", "print"],
    icon: ICON_MERCH,
  },
]

const TILE_COUNT = 6

const iconFor = (name: string) => {
  const lower = name.toLowerCase()
  return (
    CANONICAL.find((entry) =>
      entry.match.some((keyword) => lower.includes(keyword))
    )?.icon ?? ICON_MERCH
  )
}

type Tile = {
  key: string
  name: string
  href: string
  icon: React.ReactNode
}

export default async function BrowseCategories() {
  const { t } = await getServerTranslations()

  let categories: HttpTypes.StoreProductCategory[] = []

  try {
    categories = ((await listCategories()) ?? []).filter(
      (category) => !category.parent_category
    )
  } catch {
    categories = []
  }

  // Real backend categories first, then top up with the remaining canonical
  // tiles so the grid never looks sparse or cut off.
  const real: Tile[] = categories.map((category) => ({
    key: category.id,
    name: category.name,
    href: `/categories/${category.handle}`,
    icon: iconFor(category.name),
  }))

  const used = CANONICAL.filter((entry) =>
    categories.some((category) =>
      entry.match.some((keyword) => category.name.toLowerCase().includes(keyword))
    )
  ).map((entry) => entry.key)

  const padding: Tile[] = CANONICAL.filter(
    (entry) => !used.includes(entry.key)
  ).map((entry) => ({
    key: `default-${entry.key}`,
    name: t.home[entry.key],
    href: "/store",
    icon: entry.icon,
  }))

  const items: Tile[] = [...real, ...padding].slice(0, TILE_COUNT)

  return (
    <section className="w-full bg-white">
      <div className="content-container py-14 small:py-20">
        <div className="mb-10 flex flex-col gap-5 small:flex-row small:items-end small:justify-between">
          <div className="max-w-xl">
            <span
              className="inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.28em]"
              style={{ color: BRAND_NAVY }}
            >
              <span
                className="h-px w-8"
                style={{ backgroundColor: BRAND_GOLD }}
              />
              {t.home.shopTheEdit}
            </span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-black small:text-4xl">
              {t.home.browseTitle}
            </h2>
            <p
              className="mt-3 text-sm leading-6"
              style={{ color: BRAND_SLATE }}
            >
              {t.home.browseCopy}
            </p>
          </div>

          <LocalizedClientLink
            href="/store"
            className="group inline-flex w-fit items-center gap-2 rounded-circle border bg-white px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F3B59] hover:text-white"
            style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
          >
            {t.home.viewAllProducts}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </LocalizedClientLink>
        </div>

        <ul className="grid grid-cols-2 gap-4 xsmall:grid-cols-3 medium:grid-cols-6">
          {items.map((item, index) => {
            const isNavy = index % 2 === 0

            return (
              <li key={item.key}>
                <LocalizedClientLink
                  href={item.href}
                  className={`group relative flex min-h-[172px] flex-col justify-between overflow-hidden rounded-[22px] border p-4 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_46px_-28px_rgba(15,59,89,0.5)] small:p-5 ${
                    isNavy ? "border-white/10" : "border-[#0F3B59]/15"
                  }`}
                  style={{
                    backgroundColor: isNavy ? BRAND_NAVY : BRAND_SAND,
                  }}
                  data-testid="category-tile"
                >
                  <span
                    className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-circle transition-transform duration-500 group-hover:scale-125 ${
                      isNavy ? "bg-white/10" : "bg-white/40"
                    }`}
                    aria-hidden
                  />
                  <span
                    className={`pointer-events-none absolute -bottom-8 -left-5 h-20 w-20 rounded-circle border ${
                      isNavy ? "border-white/15" : "border-white/60"
                    }`}
                    aria-hidden
                  />

                  <div className="relative flex items-start justify-between">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-circle shadow-sm transition-all duration-300 group-hover:scale-105 ${
                        isNavy
                          ? "bg-white/10 text-[#DBA12C] group-hover:bg-white group-hover:text-[#0F3B59]"
                          : "bg-white/70 text-[#0F3B59] group-hover:bg-white"
                      }`}
                    >
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden
                      >
                        {item.icon}
                      </svg>
                    </span>

                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-circle border transition-all duration-300 ${
                        isNavy
                          ? "border-white/30 bg-white/10 text-white/75 group-hover:border-[#DBA12C] group-hover:bg-[#DBA12C] group-hover:text-[#0F3B59]"
                          : "border-[#0F3B59]/30 bg-white/40 text-[#0F3B59] group-hover:border-[#0F3B59] group-hover:bg-[#0F3B59] group-hover:text-white"
                      }`}
                      aria-hidden
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      >
                        <path d="M7 17 17 7M9 7h8v8" />
                      </svg>
                    </span>
                  </div>

                  <div className="relative mt-8">
                    <span
                      className={`block text-sm font-semibold leading-5 ${
                        isNavy ? "text-white" : "text-[#0F3B59]"
                      }`}
                    >
                      {item.name}
                    </span>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.18em] transition-colors ${
                        isNavy
                          ? "text-white/70 group-hover:text-white"
                          : "text-[#5B7080] group-hover:text-[#0F3B59]"
                      }`}
                    >
                      {t.home.explore}
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden
                      >
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    </span>
                  </div>
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
