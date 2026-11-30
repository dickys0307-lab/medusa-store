import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  STOREFRONT_NAME,
  STOREFRONT_TAGLINE,
} from "@lib/brand"

export const metadata: Metadata = {
  title: "About Us",
  description: `The story behind ${STOREFRONT_NAME}.`,
}

const VALUES = [
  {
    title: "Honest materials",
    body: "We choose fabrics, finishes, and components that hold up — no fillers, no shortcuts.",
    accent: BRAND_NAVY,
  },
  {
    title: "Made to last",
    body: "Every piece is built to be used daily and kept for years, not a single season.",
    accent: BRAND_GOLD,
  },
  {
    title: "Considered design",
    body: "Clean lines and quiet details, so what you own always fits together.",
    accent: BRAND_SLATE,
  },
]

export default function AboutPage() {
  return (
    <div className="bg-white">
      <section className="content-container flex flex-col items-center gap-y-4 pb-14 pt-6 text-center small:pb-20 small:pt-10">
        <span
          className="inline-flex items-center gap-3 text-xsmall-regular uppercase tracking-[0.3em]"
          style={{ color: BRAND_NAVY }}
        >
          <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
          Our story
        </span>
        <h1 className="max-w-3xl text-3xl-regular small:text-4xl font-semibold leading-tight text-black">
          {STOREFRONT_TAGLINE}
        </h1>
        <p className="max-w-xl text-base small:text-lg" style={{ color: BRAND_SLATE }}>
          {STOREFRONT_NAME} began with a simple frustration: too much stuff, too
          little of it good. So we set out to build a smaller, better catalogue —
          everyday essentials made properly, priced fairly, and designed to stay
          with you.
        </p>
      </section>

      <section className="content-container grid grid-cols-1 xsmall:grid-cols-3 gap-10 border-t py-14" style={{ borderColor: BRAND_WARM_GRAY }}>
        {VALUES.map((value) => (
          <div key={value.title} className="flex flex-col gap-y-3">
            <span
              className="h-1 w-12 rounded-circle"
              style={{ backgroundColor: value.accent }}
            />
            <h2 className="text-base-semi text-black">{value.title}</h2>
            <p className="text-small-regular" style={{ color: BRAND_SLATE }}>
              {value.body}
            </p>
          </div>
        ))}
      </section>

      <section className="content-container py-14 small:py-20">
        <div
          className="relative overflow-hidden rounded-large border px-8 py-14 small:px-16 small:py-20 text-center"
          style={{ borderColor: BRAND_WARM_GRAY }}
        >
          <span
            className="absolute left-0 top-0 h-full w-1.5"
            style={{ backgroundColor: BRAND_NAVY }}
            aria-hidden
          />
          <div className="flex flex-col items-center gap-y-5">
            <span
              className="text-xsmall-regular uppercase tracking-[0.3em]"
              style={{ color: BRAND_NAVY }}
            >
              Ready when you are
            </span>
            <h2 className="max-w-2xl text-xl-semi text-black">
              Have a look at what we make.
            </h2>
            <LocalizedClientLink
              href="/store"
              className="mt-2 inline-flex items-center rounded-circle px-7 py-3 text-base-semi text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: BRAND_NAVY }}
            >
              Visit the store
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </div>
  )
}
