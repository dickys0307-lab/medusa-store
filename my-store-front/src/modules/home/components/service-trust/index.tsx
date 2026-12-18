import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_WHATSAPP_URL,
} from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"

const ICON_SHIPPING = (
  <g
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 7h11v8H3z" />
    <path d="M14 10h4l3 3v2h-7z" />
    <circle cx="7" cy="17" r="1.6" />
    <circle cx="17.5" cy="17" r="1.6" />
  </g>
)

const ICON_PAYMENT = (
  <g
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 3l7 3v5c0 4.5-3 8.2-7 9.5C8 19.2 5 15.5 5 11V6l7-3z" />
    <path d="M9.5 11.6l1.8 1.8 3.4-3.6" />
  </g>
)

const ICON_ORIGINAL = (
  <g
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 3l2.4 1.6 3.6-.3.3 3.6L20 12l-1.7 3.1.3 3.6-3.6-.3L12 21l-2.4-1.6-3.6.3.3-3.6L4 12l1.7-3.1-.3-3.6 3.6.3L12 3z" />
    <path d="M9.4 12.2l1.8 1.8 3.4-3.7" />
  </g>
)

const ICON_SUPPORT = (
  <g
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 12a8 8 0 0 1 16 0" />
    <path d="M4 12v4a2 2 0 0 0 2 2h1v-6H6a2 2 0 0 0-2 2Z" />
    <path d="M20 12v4a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2Z" />
    <path d="M17 18v1a2 2 0 0 1-2 2h-2" />
  </g>
)

/**
 * Section 5 — compact service & trust strip shown just above the footer.
 * These are factual store policies, not fabricated statistics.
 */
export default async function ServiceTrustStrip() {
  const { t } = await getServerTranslations()

  const SERVICES = [
    {
      title: t.home.serviceLocalTitle,
      description: t.home.serviceLocalCopy,
      icon: ICON_SHIPPING,
    },
    {
      title: t.home.servicePaymentTitle,
      description: t.home.servicePaymentCopy,
      icon: ICON_PAYMENT,
    },
    {
      title: t.home.serviceOriginalTitle,
      description: t.home.serviceOriginalCopy,
      icon: ICON_ORIGINAL,
    },
    {
      title: t.home.serviceSupportTitle,
      description: (
        <>
          {t.home.serviceSupportPrefix}
          <a
            href={SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#0F3B59] underline decoration-[#DBA12C] decoration-2 underline-offset-4 transition-colors hover:text-[#8A6414]"
          >
            {SUPPORT_PHONE_DISPLAY}
          </a>
          {t.home.serviceSupportSuffix}
        </>
      ),
      icon: ICON_SUPPORT,
    },
  ]

  return (
    <section
      className="w-full border-y bg-white"
      style={{ borderColor: BRAND_WARM_GRAY }}
    >
      <div className="content-container py-12 small:py-16">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <span
            className="inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.28em]"
            style={{ color: BRAND_NAVY }}
          >
            <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
            {t.home.serviceBadge}
            <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
          </span>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-black small:text-4xl">
            {t.home.serviceTitle}
          </h2>
        </div>

        <ul className="grid grid-cols-1 gap-4 xsmall:grid-cols-2 small:grid-cols-4">
          {SERVICES.map((service) => (
            <li
              key={service.title}
              className="group flex h-full flex-col rounded-[22px] border bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_46px_-34px_rgba(15,59,89,0.5)] small:p-6"
              style={{ borderColor: BRAND_WARM_GRAY }}
              data-testid="service-trust-card"
            >
              <span
                className="inline-flex h-11 w-11 items-center justify-center rounded-circle transition-transform duration-300 group-hover:-rotate-6"
                style={{ backgroundColor: "#FDF3DE", color: BRAND_NAVY }}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden
                >
                  {service.icon}
                </svg>
              </span>
              <h3 className="mt-4 text-sm font-semibold leading-snug text-black">
                {service.title}
              </h3>
              <p
                className="mt-2 text-[12px] leading-5"
                style={{ color: BRAND_SLATE }}
              >
                {service.description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
