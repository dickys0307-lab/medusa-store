"use client"

import { isStripeLike } from "@lib/constants"
import { HttpTypes } from "@medusajs/types"
import dynamic from "next/dynamic"
import React from "react"

const StripeWrapper = dynamic(() => import("./stripe-wrapper"), { ssr: false })

const stripeKey =
  process.env.NEXT_PUBLIC_STRIPE_KEY ||
  process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  children: React.ReactNode
}

const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ cart, children }) => {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  if (isStripeLike(paymentSession?.provider_id) && paymentSession && stripeKey) {
    return (
      <StripeWrapper paymentSession={paymentSession}>{children}</StripeWrapper>
    )
  }

  return <div>{children}</div>
}

export default PaymentWrapper
