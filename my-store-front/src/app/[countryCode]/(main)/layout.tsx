import { Metadata } from "next"
import { Suspense } from "react"
import { Toaster } from "@medusajs/ui"

import { listCartOptions, retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getBaseURL } from "@lib/util/env"
import repeat from "@lib/util/repeat"
import { BRAND_WARM_GRAY } from "@lib/brand"
import LocaleProvider from "@lib/context/locale-context"
import WishlistProvider from "@lib/context/wishlist-context"
import { getServerLocale } from "@lib/i18n/server"
import { StoreCartShippingOption } from "@medusajs/types"
import CartAutoSync from "@modules/layout/components/cart-mismatch-banner"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"
import FreeShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

/**
 * Placeholder for the header while `Nav` resolves its regions / customer
 * lookup. Matching the real bar's height keeps the layout shift at zero and,
 * more importantly, lets the page content stream to the browser immediately
 * instead of waiting behind the header's backend calls.
 */
function NavSkeleton() {
  return (
    <div className="sticky top-0 inset-x-0 z-50">
      <header
        className="relative h-16 mx-auto border-b bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75"
        style={{ borderColor: BRAND_WARM_GRAY }}
      >
        <div className="content-container flex h-full w-full items-center justify-between">
          <div className="brand-skeleton h-4 w-28 rounded-full" />
          <div className="hidden items-center gap-x-7 small:flex">
            {repeat(5).map((index) => (
              <div key={index} className="brand-skeleton h-3 w-16 rounded-full" />
            ))}
          </div>
          <div className="brand-skeleton h-8 w-24 rounded-full" />
        </div>
      </header>
    </div>
  )
}

/**
 * Cart-dependent chrome (mismatch banner + free shipping nudge).
 *
 * Kept as its own async component so we can stream it inside a Suspense
 * boundary. This way the page content (children) renders immediately instead of
 * waiting for the cart / customer requests to resolve — removing the perceived
 * lag when navigating between pages.
 */
async function CartChrome() {
  const cart = await retrieveCart().catch(() => null)

  if (!cart) {
    return null
  }

  // Customer is only needed for the mismatch banner; fetch it in parallel with
  // the (guarded) shipping options lookup.
  const [customer, shippingOptions] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listCartOptions()
      .then(({ shipping_options }) => shipping_options)
      .catch(() => [] as StoreCartShippingOption[]),
  ])

  return (
    <>
      {customer && <CartAutoSync customer={customer} cart={cart} />}
      <FreeShippingPriceNudge
        variant="popup"
        cart={cart}
        shippingOptions={shippingOptions}
      />
    </>
  )
}

export default async function PageLayout(props: { children: React.ReactNode }) {
  const locale = await getServerLocale()

  return (
    <LocaleProvider initialLocale={locale}>
      <WishlistProvider>
        <Suspense fallback={<NavSkeleton />}>
          <Nav />
        </Suspense>
        <Suspense fallback={null}>
          <CartChrome />
        </Suspense>
        {props.children}
        <Footer />
        <Toaster />
      </WishlistProvider>
    </LocaleProvider>
  )
}
