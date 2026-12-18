import { HttpTypes } from "@medusajs/types"

import { listCollections } from "@lib/data/collections"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  BRAND_GOLD,
  BRAND_MIST,
  BRAND_NAVY,
  BRAND_SAND,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
} from "@lib/brand"
import { format } from "@lib/i18n"
import { getServerTranslations } from "@lib/i18n/server"

const ArrowRight = ({ className }: { className?: string }) => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/** Three brand colourways: deep navy, warm cream, and soft navy-tinted slate. */
const CARD_THEMES = [
  {
    surface: BRAND_NAVY,
    title: "#FFFFFF",
    body: "rgba(255,255,255,0.72)",
    divider: "rgba(255,255,255,0.22)",
    blob: "rgba(255,255,255,0.08)",
    ring: "rgba(255,255,255,0.16)",
    accent: BRAND_GOLD,
    border: `1px solid ${BRAND_NAVY}`,
  },
  {
    surface: BRAND_SAND,
    title: BRAND_NAVY,
    body: "#5E4513",
    divider: "rgba(15,59,89,0.16)",
    blob: "rgba(255,255,255,0.5)",
    ring: "rgba(15,59,89,0.12)",
    accent: BRAND_GOLD,
    border: `1px solid rgba(15,59,89,0.16)`,
  },
  {
    surface: BRAND_MIST,
    title: BRAND_NAVY,
    body: BRAND_SLATE,
    divider: "rgba(15,59,89,0.16)",
    blob: "rgba(255,255,255,0.55)",
    ring: "rgba(15,59,89,0.14)",
    accent: BRAND_NAVY,
    border: `1px solid rgba(15,59,89,0.22)`,
  },
]

/**
 * Section 4 — three side-by-side collection highlights built from the real
 * Medusa collections. Hidden entirely when the catalogue has no collections.
 */
export default async function CollectionHighlights() {
  const { t } = await getServerTranslations()

  let collections: HttpTypes.StoreCollection[] = []

  try {
    const result = await listCollections({ limit: "12", fields: "*products" })
    collections = result.collections ?? []
  } catch {
    collections = []
  }

  if (!collections.length) {
    return null
  }

  // Prefer collections that actually contain products so the cards never link
  // to an empty view.
  const sorted = [...collections].sort(
    (a, b) => (b.products?.length ?? 0) - (a.products?.length ?? 0)
  )
  const highlight = sorted.slice(0, 3)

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
              {t.home.exploreTheRange}
            </span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-black small:text-4xl">
              {t.home.shopCollections}
            </h2>
            <p className="mt-3 text-sm leading-6" style={{ color: BRAND_SLATE }}>
              {t.home.shopCollectionsCopy}
            </p>
          </div>

          <LocalizedClientLink
            href="/collections"
            className="group inline-flex w-fit items-center gap-2 rounded-circle border bg-white px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F3B59] hover:text-white"
            style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
          >
            {t.home.viewAllCollections}
            <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
          </LocalizedClientLink>
        </div>

        <div className="grid grid-cols-1 gap-4 small:grid-cols-3">
          {highlight.map((collection, index) => {
            const theme = CARD_THEMES[index % CARD_THEMES.length]
            const productCount = collection.products?.length ?? 0

            return (
              <LocalizedClientLink
                key={collection.id}
                href={`/collections/${collection.handle}`}
                className="group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[24px] p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_54px_-30px_rgba(15,59,89,0.55)] small:p-7"
                style={{ backgroundColor: theme.surface, border: theme.border }}
                data-testid="collection-highlight-card"
              >
                <span
                  className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-circle transition-transform duration-500 group-hover:scale-125"
                  style={{ backgroundColor: theme.blob }}
                  aria-hidden
                />
                <span
                  className="pointer-events-none absolute -bottom-10 -left-6 h-28 w-28 rounded-circle border"
                  style={{ borderColor: theme.ring }}
                  aria-hidden
                />

                <div className="relative flex items-start justify-between">
                  <span
                    className="text-[9px] font-semibold uppercase tracking-[0.24em]"
                    style={{ color: theme.accent }}
                  >
                    {t.home.collectionLabel}
                  </span>
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-circle transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.28)",
                      color: theme.title,
                    }}
                    aria-hidden
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M7 17 17 7M9 7h8v8" />
                    </svg>
                  </span>
                </div>

                <div className="relative mt-10">
                  <span
                    className="block text-lg font-semibold leading-tight"
                    style={{ color: theme.title }}
                  >
                    {collection.title}
                  </span>
                  <span
                    className="mt-1.5 block text-[11px]"
                    style={{ color: theme.body }}
                  >
                    {productCount > 0
                      ? format(t.home.productCount, { count: productCount })
                      : t.home.freshEdit}
                  </span>
                  <span
                    className="mt-5 inline-flex items-center gap-1.5 border-t pt-3 text-[10px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: theme.title, borderColor: theme.divider }}
                  >
                    {t.home.explore}
                    <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                </div>
              </LocalizedClientLink>
            )
          })}
        </div>
      </div>
    </section>
  )
}
