import { cookies as nextCookies } from "next/headers"

import CartTotals from "@modules/common/components/cart-totals"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderDetails from "@modules/order/components/order-details"
import ShippingDetails from "@modules/order/components/shipping-details"
import PaymentDetails from "@modules/order/components/payment-details"
import { HttpTypes } from "@medusajs/types"
import { BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
}

const CheckIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M20 6L9 17l-5-5" />
  </svg>
)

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

export default async function OrderCompletedTemplate({
  order,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()

  const isOnboarding = cookies.get("_medusa_onboarding")?.value === "true"
  const itemCount =
    order.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0

  return (
    <div className="min-h-[calc(100vh-64px)] bg-white">
      <div className="content-container max-w-6xl pb-10 pt-4 small:pb-16 small:pt-8">
        {isOnboarding && <OnboardingCta orderId={order.id} />}

        <div
          className="flex flex-col gap-8"
          data-testid="order-complete-container"
        >
          <section
            className="relative overflow-hidden rounded-[30px] border bg-white p-7 shadow-[0_30px_70px_-58px_rgba(15,59,89,0.55)] small:p-12"
            style={{ borderColor: BRAND_WARM_GRAY }}
          >
            <span
              className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-circle"
              style={{ backgroundColor: "#FDF3DE" }}
              aria-hidden
            />
            <span
              className="pointer-events-none absolute -bottom-24 right-24 h-40 w-40 rounded-circle"
              style={{ backgroundColor: "#EAF1F7" }}
              aria-hidden
            />
            <span
              className="absolute inset-x-0 top-0 h-1"
              style={{ backgroundColor: "#DBA12C" }}
              aria-hidden
            />

            <div className="relative flex flex-col gap-8 small:flex-row small:items-center small:justify-between">
              <div className="max-w-2xl">
                <span className="brand-badge-gold">
                  <CheckIcon />
                  Order confirmed
                </span>
                <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#0F3B59] small:text-4xl">
                  Thank you
                  {order.shipping_address?.first_name
                    ? `, ${order.shipping_address.first_name}`
                    : ""}
                  !
                </h1>
                <p
                  className="mt-3 text-sm leading-6"
                  style={{ color: BRAND_SLATE }}
                >
                  Your order was placed successfully. We&apos;ve sent the
                  confirmation details to{" "}
                  <span className="font-semibold text-[#0F3B59]">
                    {order.email}
                  </span>
                  .
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="brand-badge-navy">
                    Order #{order.display_id}
                  </span>
                  <span className="brand-badge-gold">
                    {new Date(order.created_at).toDateString()}
                  </span>
                </div>
              </div>

              <div className="flex w-full flex-col gap-3 small:w-auto small:items-end">
                <LocalizedClientLink
                  href="/store"
                  prefetch
                  className="brand-button-primary w-full small:w-auto"
                >
                  Continue shopping
                  <ArrowIcon />
                </LocalizedClientLink>
                <LocalizedClientLink
                  href="/account/orders"
                  prefetch
                  className="brand-button-ghost w-full small:w-auto"
                >
                  View my orders
                </LocalizedClientLink>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 small:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] small:items-start">
            <div className="flex flex-col gap-6">
              <section className="brand-card overflow-hidden !p-0">
                <div
                  className="flex items-center justify-between border-b px-6 py-5 small:px-8"
                  style={{ borderColor: BRAND_WARM_GRAY }}
                >
                  <div>
                    <span className="brand-eyebrow">Order summary</span>
                    <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
                      Your items
                    </h2>
                  </div>
                  <span className="brand-badge-navy">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </span>
                </div>
                <div className="px-6 py-2 small:px-8">
                  <Items order={order} />
                </div>
              </section>

              <section className="brand-card">
                <OrderDetails order={order} showStatus />
              </section>

              <div className="grid grid-cols-1 gap-6 xsmall:grid-cols-2">
                <section className="brand-card">
                  <ShippingDetails order={order} />
                </section>
                <section className="brand-card">
                  <PaymentDetails order={order} />
                </section>
              </div>
            </div>

            <aside className="flex flex-col gap-6 small:sticky small:top-24">
              <section className="brand-card">
                <span className="brand-eyebrow">Payment summary</span>
                <h2 className="mb-5 mt-1 text-xl font-semibold text-[#0F3B59]">
                  Order total
                </h2>
                <CartTotals totals={order} />
              </section>

              <Help />
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}
