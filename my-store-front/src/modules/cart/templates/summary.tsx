"use client"

import { Button } from "@medusajs/ui"

import { BRAND_ACTION_BUTTON } from "@lib/brand"
import { format } from "@lib/i18n"
import { useTranslations } from "@lib/context/locale-context"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import DiscountCode from "@modules/checkout/components/discount-code"
import FastDelivery from "@modules/common/icons/fast-delivery"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Package from "@modules/common/icons/package"
import { HttpTypes } from "@medusajs/types"

type SummaryProps = {
  cart: HttpTypes.StoreCart & {
    promotions: HttpTypes.StorePromotion[]
  }
}

function getCheckoutStep(cart: HttpTypes.StoreCart) {
  if (!cart?.shipping_address?.address_1 || !cart.email) {
    return "address"
  } else if (cart?.shipping_methods?.length === 0) {
    return "delivery"
  } else {
    return "payment"
  }
}

const Summary = ({ cart }: SummaryProps) => {
  const t = useTranslations()
  const step = getCheckoutStep(cart)

  return (
    <div className="flex flex-col gap-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5B7080]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
            {t.checkout.orderSummary}
          </span>
          <h2 className="mt-2 text-xl font-semibold text-[#0F3B59]">
            {t.cart.summary}
          </h2>
        </div>
        <span className="rounded-full bg-[#EAF1F7] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59]">
          {format(t.cart.itemCount, { count: cart.items?.length ?? 0 })}
        </span>
      </div>

      <DiscountCode cart={cart} />
      <Divider />
      <CartTotals totals={cart} />

      <LocalizedClientLink
        href={"/checkout?step=" + step}
        data-testid="checkout-button"
        className="group mt-1 block"
      >
        <Button
          className={`w-full ${BRAND_ACTION_BUTTON}`}
          size="large"
          data-testid="go-to-checkout-button"
        >
          {t.cart.checkout}
          <span
            aria-hidden
            className="ml-2 transition-transform duration-300 group-hover:translate-x-1"
          >
            &#8594;
          </span>
        </Button>
      </LocalizedClientLink>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FDF3DE] text-[#8A6414]">
            <Package size={14} aria-hidden />
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5B7080]">
            {t.cart.securePacking}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EAF1F7] text-[#0F3B59]">
            <FastDelivery size={16} aria-hidden />
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5B7080]">
            {t.cart.fastDelivery}
          </span>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#8AA0AE]">
        {t.cart.secureNote}
      </p>
    </div>
  )
}

export default Summary
