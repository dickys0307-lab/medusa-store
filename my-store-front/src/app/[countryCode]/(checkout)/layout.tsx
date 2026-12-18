import {
  getMidtransClientKey,
  getSnapScriptUrl,
} from "@lib/midtrans"
import { STOREFRONT_NAME } from "@lib/brand"
import LocaleProvider from "@lib/context/locale-context"
import { getServerTranslations } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"
import Script from "next/script"

export default async function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const midtransClientKey = getMidtransClientKey()
  const { locale, t } = await getServerTranslations()

  return (
    <LocaleProvider initialLocale={locale}>
      <div className="relative w-full bg-white small:min-h-screen">
        {midtransClientKey ? (
          <Script
            id="midtrans-snap"
            src={getSnapScriptUrl()}
            data-client-key={midtransClientKey}
            strategy="afterInteractive"
          />
        ) : null}
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
          <div className="h-0.5 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
          <nav className="content-container flex h-16 items-center justify-between">
            <LocalizedClientLink
              href="/cart"
              className="group flex flex-1 basis-0 items-center gap-x-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-colors hover:text-[#0B2E45]"
              data-testid="back-to-cart-link"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white transition-all duration-300 group-hover:border-[#0F3B59] group-hover:bg-[#0F3B59] group-hover:text-white">
                <ChevronDown className="rotate-90" size={14} />
              </span>
              <span className="hidden small:block">{t.checkout.backToCart}</span>
              <span className="block small:hidden">{t.common.back}</span>
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/"
              className="group inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.3em] text-[#0F3B59] transition-colors hover:text-[#0B2E45]"
              data-testid="store-link"
            >
              {STOREFRONT_NAME}
              <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C] transition-transform duration-300 group-hover:scale-125" />
            </LocalizedClientLink>
            <div className="flex flex-1 basis-0 items-center justify-end">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#DBA12C]/30 bg-[#FDF3DE] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A6414]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
                {t.common.secureCheckout}
              </span>
            </div>
          </nav>
        </header>
        <div className="relative" data-testid="checkout-container">
          {children}
        </div>
        <footer className="border-t border-[#E2E8F0] py-6">
          <div className="content-container flex flex-col items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8AA0AE] small:flex-row">
            <span className="inline-flex items-center gap-2 text-[#0F3B59]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
              {STOREFRONT_NAME}
            </span>
            <span>{t.common.secureCheckoutFooter}</span>
          </div>
        </footer>
      </div>
    </LocaleProvider>
  )
}
