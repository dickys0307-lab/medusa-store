import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@medusajs/ui"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MedusaCTA from "@modules/layout/components/medusa-cta"
import NewsletterSignup from "@modules/layout/components/newsletter-signup"
import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  STOREFRONT_NAME,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_WHATSAPP_URL,
} from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"

const SOCIALS = [
  {
    label: "Instagram",
    href: "https://instagram.com",
    path: "M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Zm0-2.2a5.6 5.6 0 1 1 0 11.2A5.6 5.6 0 0 1 12 6.4Zm5.8-.4a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0ZM7.6 3.4h8.8a4.2 4.2 0 0 1 4.2 4.2v8.8a4.2 4.2 0 0 1-4.2 4.2H7.6a4.2 4.2 0 0 1-4.2-4.2V7.6a4.2 4.2 0 0 1 4.2-4.2Zm0 2.2a2 2 0 0 0-2 2v8.8a2 2 0 0 0 2 2h8.8a2 2 0 0 0 2-2V7.6a2 2 0 0 0-2-2H7.6Z",
  },
  {
    label: "X",
    href: "https://x.com",
    path: "M17.3 3h3.1l-6.8 7.8L21.6 21h-6.2l-4.4-5.8L5.9 21H2.8l7.2-8.3L2.4 3h6.4l4 5.3L17.3 3Zm-1.1 16.1h1.7L7.9 4.8H6.1l10.1 14.3Z",
  },
  {
    label: "Facebook",
    href: "https://facebook.com",
    path: "M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.6V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.5V13h2.4v8h3.6Z",
  },
]

export default async function Footer() {
  // Guard backend calls so the footer still renders if the backend is offline.
  let collections: HttpTypes.StoreCollection[] = []
  let productCategories: HttpTypes.StoreProductCategory[] = []

  try {
    const result = await listCollections({ fields: "*products" })
    collections = result.collections ?? []
  } catch {
    collections = []
  }

  try {
    productCategories = (await listCategories()) ?? []
  } catch {
    productCategories = []
  }

  const { t } = await getServerTranslations()

  const quickLinks = [
    { label: t.nav.home, href: "/" },
    { label: t.store.title, href: "/store" },
    { label: t.nav.membership, href: "/membership" },
    { label: t.account.title, href: "/account" },
    { label: t.nav.cart, href: "/cart" },
    { label: t.footer.contactUs, href: "/contact" },
  ]

  const topCategories = productCategories.filter(
    (category) => !category.parent_category
  )

  return (
    <footer
      className="w-full border-t bg-white"
      style={{ borderColor: BRAND_WARM_GRAY }}
    >
      <div className="content-container py-16">
        <div className="grid grid-cols-1 xsmall:grid-cols-2 small:grid-cols-4 gap-10 small:gap-8">
          {/* Brand / bio */}
          <div className="flex flex-col gap-y-5 small:pr-6">
            <LocalizedClientLink
              href="/"
              className="txt-compact-xlarge-plus uppercase tracking-[0.28em]"
              style={{ color: BRAND_NAVY }}
            >
              {STOREFRONT_NAME}
            </LocalizedClientLink>
            <p className="text-small-regular" style={{ color: BRAND_SLATE }}>
              {t.footer.tagline}
            </p>
            <div className="flex items-center gap-x-3">
              {SOCIALS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-circle border transition-colors hover:bg-[#0F3B59] hover:text-white"
                  style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_NAVY }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden
                  >
                    <path d={social.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className="flex flex-col gap-y-4">
            <span
              className="text-xsmall-regular uppercase tracking-[0.24em]"
              style={{ color: BRAND_NAVY }}
            >
              {t.footer.quickLinks}
            </span>
            <ul className="grid grid-cols-1 gap-y-3 text-small-regular">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <LocalizedClientLink
                    className="transition-colors hover:text-[#0F3B59]"
                    style={{ color: BRAND_SLATE }}
                    href={link.href}
                  >
                    {link.label}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories / collections */}
          <div className="flex flex-col gap-y-4">
            <span
              className="text-xsmall-regular uppercase tracking-[0.24em]"
              style={{ color: BRAND_NAVY }}
            >
              {t.footer.shop}
            </span>
            <ul className="grid grid-cols-1 gap-y-3 text-small-regular">
              {topCategories.slice(0, 5).map((category) => (
                <li key={category.id}>
                  <LocalizedClientLink
                    className="transition-colors hover:text-[#0F3B59]"
                    style={{ color: BRAND_SLATE }}
                    href={`/categories/${category.handle}`}
                  >
                    {category.name}
                  </LocalizedClientLink>
                </li>
              ))}
              {collections.slice(0, 3).map((collection) => (
                <li key={collection.id}>
                  <LocalizedClientLink
                    className="transition-colors hover:text-[#0F3B59]"
                    style={{ color: BRAND_SLATE }}
                    href={`/collections/${collection.handle}`}
                  >
                    {collection.title}
                  </LocalizedClientLink>
                </li>
              ))}
              {!topCategories.length && !collections.length && (
                <li>
                  <LocalizedClientLink
                    className="transition-colors hover:text-[#0F3B59]"
                    style={{ color: BRAND_SLATE }}
                    href="/store"
                  >
                    {t.footer.allProducts}
                  </LocalizedClientLink>
                </li>
              )}
            </ul>
          </div>

          {/* Newsletter + contact */}
          <div className="flex flex-col gap-y-4">
            <span
              className="text-xsmall-regular uppercase tracking-[0.24em]"
              style={{ color: BRAND_NAVY }}
            >
              {t.footer.newsletter}
            </span>
            <p className="text-small-regular" style={{ color: BRAND_SLATE }}>
              {t.footer.newsletterCopy}
            </p>
            <NewsletterSignup />
            <div
              className="mt-1 flex flex-col gap-y-2 text-small-regular"
              style={{ color: BRAND_SLATE }}
            >
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-x-2 transition-colors hover:text-[#0F3B59]"
              >
                <span
                  className="h-1.5 w-1.5 rounded-circle"
                  style={{ backgroundColor: BRAND_GOLD }}
                />
                WhatsApp {SUPPORT_PHONE_DISPLAY}
              </a>
              <a
                href="mailto:hello@norda.store"
                className="inline-flex items-center gap-x-2 transition-colors hover:text-[#0F3B59]"
              >
                <span
                  className="h-1.5 w-1.5 rounded-circle"
                  style={{ backgroundColor: BRAND_GOLD }}
                />
                hello@norda.store
              </a>
              <span>{t.footer.supportHours}</span>
            </div>
          </div>
        </div>
      </div>

      <div
        className="border-t"
        style={{ borderColor: BRAND_WARM_GRAY }}
      >
        <div className="content-container flex flex-col small:flex-row gap-3 items-center justify-between py-6 text-ui-fg-muted">
          <Text className="txt-compact-small">
            © {new Date().getFullYear()} {STOREFRONT_NAME}. {t.footer.rights}
          </Text>
          <MedusaCTA />
        </div>
      </div>
    </footer>
  )
}
