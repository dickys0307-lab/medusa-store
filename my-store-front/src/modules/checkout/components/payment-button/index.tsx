"use client"

import { BRAND_ACTION_BUTTON } from "@lib/brand"
import { isManual, isMidtrans, isStripeLike, isXendit } from "@lib/constants"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@medusajs/ui"
import dynamic from "next/dynamic"
import React from "react"

const LoadingPaymentButton = () => (
  <Button disabled type="button" className={BRAND_ACTION_BUTTON}>
    Preparing payment...
  </Button>
)

const StripePaymentButton = dynamic(() => import("./stripe-payment-button"), {
  ssr: false,
  loading: LoadingPaymentButton,
})

const MidtransPaymentButton = dynamic(() => import("./midtrans-payment-button"), {
  ssr: false,
  loading: LoadingPaymentButton,
})

const XenditPaymentButton = dynamic(() => import("./xendit-payment-button"), {
  ssr: false,
  loading: LoadingPaymentButton,
})

const ManualTestPaymentButton = dynamic(
  () => import("./manual-test-payment-button"),
  { ssr: false, loading: LoadingPaymentButton }
)

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession =
    cart.payment_collection?.payment_sessions?.find(
      (session) => session.status === "pending"
    ) ?? cart.payment_collection?.payment_sessions?.[0]

  switch (true) {
    case isStripeLike(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isMidtrans(paymentSession?.provider_id):
      return (
        <MidtransPaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isXendit(paymentSession?.provider_id):
      return (
        <XenditPaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton notReady={notReady} data-testid={dataTestId} />
      )
    default:
      return (
        <Button disabled className={BRAND_ACTION_BUTTON}>
          Select a payment method
        </Button>
      )
  }
}

export default PaymentButton
