import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getMyMembership } from "@lib/data/membership"
import CheckoutSteps from "@modules/checkout/components/checkout-steps"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { BRAND_CARD } from "@lib/brand"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout() {
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()

  const membership = customer
    ? await getMyMembership().catch(() => null)
    : null

  const vipVouchers = (membership?.vouchers ?? []).filter(
    (voucher) => voucher.status === "available" && !voucher.is_expired
  )

  return (
    <div className="bg-white">
      <div className="content-container pb-8 pt-4 small:pb-12 small:pt-6">
        <div className={`${BRAND_CARD} mb-7 overflow-hidden small:mb-9`}>
          <div className="h-1 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
          <div className="flex flex-col gap-6 p-5 small:flex-row small:items-center small:justify-between small:p-6">
            <div>
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#5B7080]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
                Checkout
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[#0F3B59] small:text-3xl">
                Complete your order
              </h1>
              <p className="mt-1.5 text-sm text-[#5B7080]">
                A few quick steps to a secure delivery.
              </p>
            </div>
            <Suspense
              fallback={
                <div className="h-9 w-full max-w-sm animate-pulse rounded-full bg-[#EAF1F7] small:w-80" />
              }
            >
              <CheckoutSteps />
            </Suspense>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 small:grid-cols-[minmax(0,1fr)_390px] small:items-start large:gap-12">
          <PaymentWrapper cart={cart}>
            <CheckoutForm cart={cart} customer={customer} />
          </PaymentWrapper>
          <CheckoutSummary cart={cart} vipVouchers={vipVouchers} />
        </div>
      </div>
    </div>
  )
}
