import { Suspense } from "react"

import { listRegions } from "@lib/data/regions"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { retrieveCustomer } from "@lib/data/customer"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import NavSearch from "@modules/layout/components/nav-search"
import SideMenu from "@modules/layout/components/side-menu"
import User from "@modules/common/icons/user"
import CartIcon from "@modules/common/icons/cart"
import { BRAND_GOLD, BRAND_NAVY, BRAND_WARM_GRAY, STOREFRONT_NAME } from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"
import type { Messages } from "@lib/i18n"

// Primary navigation, mirrored by the mobile side menu. Labels are resolved
// from the active language dictionary at render time.
export const NAV_LINKS: {
  labelKey: keyof Messages["nav"]
  href: string
  highlight?: boolean
}[] = [
  { labelKey: "home", href: "/" },
  { labelKey: "collections", href: "/collections" },
  { labelKey: "membership", href: "/membership", highlight: true },
  { labelKey: "about", href: "/about" },
  { labelKey: "blog", href: "/blog" },
]

export default async function Nav() {
  // Guard every call so a slow/unreachable backend never crashes the header.
  const [regions, locales, currentLocale, customer, { t }] = await Promise.all([
    listRegions()
      .then((regions: StoreRegion[]) => regions)
      .catch(() => [] as StoreRegion[]),
    listLocales().catch(() => null),
    getLocale().catch(() => null),
    retrieveCustomer().catch(() => null),
    getServerTranslations(),
  ])

  return (
    <div className="sticky top-0 inset-x-0 z-50 group">
      <header
        className="relative h-16 mx-auto border-b bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75"
        style={{ borderColor: BRAND_WARM_GRAY }}
      >
        <nav className="content-container flex items-center justify-between w-full h-full text-small-regular">
          {/* Left: mobile menu trigger + wordmark */}
          <div className="flex-1 basis-0 h-full flex items-center gap-x-4">
            <div className="h-full small:hidden">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
              />
            </div>
            <LocalizedClientLink
              href="/"
              className="txt-compact-xlarge-plus uppercase tracking-[0.28em] transition-colors hover:text-[#0F3B59]"
              style={{ color: BRAND_NAVY }}
              data-testid="nav-store-link"
            >
              {STOREFRONT_NAME}
            </LocalizedClientLink>
          </div>

          {/* Center: primary navigation */}
          <ul className="hidden small:flex items-center justify-center gap-x-7">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <LocalizedClientLink
                  href={link.href}
                  className={
                    link.highlight
                      ? "inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#0F3B59] transition-colors hover:text-[#8A6414]"
                      : "text-[11px] uppercase tracking-[0.16em] transition-colors hover:text-[#0F3B59]"
                  }
                >
                  {link.highlight && (
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: BRAND_GOLD }}
                      aria-hidden
                    />
                  )}
                  {t.nav[link.labelKey]}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>

          {/* Right: search + auth + cart */}
          <div className="flex items-center gap-x-5 h-full flex-1 basis-0 justify-end">
            <NavSearch />
            {customer ? (
              <LocalizedClientLink
                href="/account"
                className="flex items-center gap-x-2 transition-colors hover:text-[#0F3B59]"
                data-testid="nav-account-link"
              >
                <User size="18" />
                <span className="hidden small:inline">
                  {customer.first_name || t.nav.account}
                </span>
              </LocalizedClientLink>
            ) : (
              <LocalizedClientLink
                href="/login"
                className="hidden small:inline-flex items-center rounded-circle border px-5 py-1.5 text-[11px] uppercase tracking-[0.16em] transition-colors hover:bg-[#0F3B59] hover:text-white"
                style={{ borderColor: BRAND_NAVY, color: BRAND_NAVY }}
                data-testid="nav-login-link"
              >
                {t.nav.login}
              </LocalizedClientLink>
            )}

            <Suspense
              fallback={
                <LocalizedClientLink
                  className="inline-flex items-center text-black transition-colors hover:text-[#0F3B59]"
                  href="/cart"
                  aria-label={t.nav.cart}
                  data-testid="nav-cart-link"
                >
                  <CartIcon size={20} />
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </header>
    </div>
  )
}
