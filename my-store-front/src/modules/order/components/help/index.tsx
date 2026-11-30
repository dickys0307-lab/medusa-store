import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BRAND_WARM_GRAY } from "@lib/brand"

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
  return (
    <div className="brand-card">
      <span className="brand-eyebrow">Support</span>
      <h2 className="mb-2 mt-1 text-xl font-semibold text-[#0F3B59]">
        Need help?
      </h2>
      <p className="text-sm leading-6 text-[#5B7080]">
        Our team is here for questions about delivery, returns, or anything
        else.
      </p>

      <div
        className="my-5 h-px w-full"
        style={{ backgroundColor: BRAND_WARM_GRAY }}
        aria-hidden
      />

      <ul className="flex flex-col gap-2">
        <li>
          <LocalizedClientLink
            href="/contact"
            prefetch
            className="group flex items-center justify-between rounded-xl bg-[#EAF1F7] px-4 py-3 text-sm font-semibold text-[#0F3B59] transition-colors hover:bg-[#0F3B59] hover:text-white"
          >
            Contact support
            <span className="transition-transform duration-300 group-hover:translate-x-1">
              <ArrowIcon />
            </span>
          </LocalizedClientLink>
        </li>
        <li>
          <LocalizedClientLink
            href="/contact"
            prefetch
            className="group flex items-center justify-between rounded-xl border border-[#E2E8F0] px-4 py-3 text-sm font-semibold text-[#0F3B59] transition-colors hover:border-[#0F3B59]"
          >
            Returns &amp; exchanges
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
