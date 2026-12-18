"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BRAND_WARM_GRAY, SUPPORT_WHATSAPP_URL } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"

const ArrowIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const Help = () => {
  const t = useTranslations()
  return (
    <div className="brand-card">
      <span className="brand-eyebrow">{t.order.supportEyebrow}</span>
      <h2 className="mb-2 mt-1 text-xl font-semibold text-[#0F3B59]">
        {t.order.needHelp}
      </h2>
      <p className="text-sm leading-6 text-[#5B7080]">
        {t.order.needHelpBody}
      </p>

      <div
        className="my-5 h-px w-full"
        style={{ backgroundColor: BRAND_WARM_GRAY }}
        aria-hidden
      />

      <ul className="flex flex-col gap-2">
        <li>
          <a
            href={SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="group flex items-center justify-between rounded-xl border border-[#E2E8F0] px-4 py-3 text-sm font-semibold text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
            data-testid="help-contact-support-link"
          >
            {t.order.contactSupport}
            <span className="transition-transform duration-300 group-hover:translate-x-1">
              <ArrowIcon />
            </span>
          </a>
        </li>
        <li>
          <LocalizedClientLink
            href="/contact"
            prefetch
            className="group flex items-center justify-between rounded-xl border border-[#E2E8F0] px-4 py-3 text-sm font-semibold text-[#0F3B59] transition-colors hover:border-[#0F3B59]"
          >
            {t.order.returnsExchanges}
            <span className="transition-transform duration-300 group-hover:translate-x-1">
              <ArrowIcon />
            </span>
          </LocalizedClientLink>
        </li>
      </ul>
    </div>
  )
}

export default Help
