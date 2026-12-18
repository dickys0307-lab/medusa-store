import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_WHATSAPP_URL,
} from "@lib/brand"

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Get in touch with our team.",
}

type ContactDetail = {
  label: string
  value: string
  accent: string
  href?: string
}

const DETAILS: ContactDetail[] = [
  {
    label: "WhatsApp",
    value: SUPPORT_PHONE_DISPLAY,
    accent: BRAND_GOLD,
    href: SUPPORT_WHATSAPP_URL,
  },
  {
    label: "Email",
    value: "hello@norda.store",
    accent: BRAND_NAVY,
    href: "mailto:hello@norda.store",
  },
  { label: "Hours", value: "Mon–Fri, 9:00–17:00", accent: BRAND_NAVY },
  { label: "Studio", value: "24 Harbour Lane, Suite 5", accent: BRAND_GOLD },
]

export default function ContactPage() {
  return (
    <div className="content-container pb-14 pt-6 small:pb-20 small:pt-10">
      <header className="mb-12 flex flex-col items-center gap-y-3 text-center">
        <span
          className="inline-flex items-center gap-3 text-xsmall-regular uppercase tracking-[0.3em]"
          style={{ color: BRAND_NAVY }}
        >
          <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
          Say hello
        </span>
        <h1 className="text-3xl-regular small:text-4xl font-semibold text-black">
          Contact Us
        </h1>
        <p className="max-w-lg text-base" style={{ color: BRAND_SLATE }}>
          Questions about an order, a product, or a return? We usually reply
          within one business day.
        </p>
      </header>

      <div className="grid grid-cols-1 xsmall:grid-cols-2 medium:grid-cols-4 gap-5">
        {DETAILS.map((detail) => (
          <div
            key={detail.label}
            className="flex flex-col gap-y-3 rounded-large border bg-white p-6"
            style={{ borderColor: BRAND_WARM_GRAY }}
          >
            <span
              className="h-1 w-10 rounded-circle"
              style={{ backgroundColor: detail.accent }}
            />
            <span
              className="text-xsmall-regular uppercase tracking-[0.2em]"
              style={{ color: BRAND_NAVY }}
            >
              {detail.label}
            </span>
            {detail.href ? (
              <a
                href={detail.href}
                target={detail.href.startsWith("http") ? "_blank" : undefined}
                rel={detail.href.startsWith("http") ? "noreferrer" : undefined}
                className="text-base-semi text-black underline decoration-2 underline-offset-4 transition-colors hover:text-[#0F3B59]"
                style={{ textDecorationColor: BRAND_GOLD }}
              >
                {detail.value}
              </a>
            ) : (
              <span className="text-base-semi text-black">{detail.value}</span>
            )}
          </div>
        ))}
      </div>

      <div
        className="mt-10 flex flex-col items-center gap-y-5 rounded-large border px-8 py-14 text-center"
        style={{ borderColor: BRAND_WARM_GRAY }}
      >
        <h2 className="max-w-xl text-xl-semi text-black">
          Prefer to browse first?
        </h2>
        <p className="max-w-md text-base" style={{ color: BRAND_SLATE }}>
          Take a look at the catalogue — we are happy to help you choose.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <LocalizedClientLink
            href="/store"
            className="rounded-circle px-7 py-3 text-base-semi text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: BRAND_NAVY }}
          >
            Shop now
          </LocalizedClientLink>
          <a
            href={SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="rounded-circle border px-7 py-3 text-base-semi transition-colors hover:bg-black hover:text-white"
            style={{ borderColor: BRAND_NAVY, color: BRAND_NAVY }}
          >
            Chat WhatsApp
          </a>
          <a
            href="mailto:hello@norda.store"
            className="rounded-circle border px-7 py-3 text-base-semi transition-colors hover:bg-black hover:text-white"
            style={{ borderColor: BRAND_NAVY, color: BRAND_NAVY }}
          >
            Email us
          </a>
        </div>
      </div>
    </div>
  )
}
