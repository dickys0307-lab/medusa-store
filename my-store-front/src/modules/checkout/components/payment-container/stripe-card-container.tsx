import { Text } from "@medusajs/ui"
import { CardElement } from "@stripe/react-stripe-js"
import type { StripeCardElementOptions } from "@stripe/stripe-js"
import React, { useContext, useMemo, type JSX } from "react"

import { useTranslations } from "@lib/context/locale-context"
import SkeletonCardDetails from "@modules/skeletons/components/skeleton-card-details"
import { StripeContext } from "../payment-wrapper/stripe-context"
import PaymentContainer from "./index"

type StripeCardContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  paymentInfoMap: Record<string, { title: string; icon: JSX.Element }>
  setCardBrand: (brand: string) => void
  setError: (error: string | null) => void
  setCardComplete: (complete: boolean) => void
}

export const StripeCardContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  paymentInfoMap,
  disabled = false,
  setCardBrand,
  setError,
  setCardComplete,
}: StripeCardContainerProps) => {
  const t = useTranslations()
  const stripeReady = useContext(StripeContext)

  const useOptions: StripeCardElementOptions = useMemo(() => {
    return {
      style: {
        base: {
          fontFamily: "Inter, sans-serif",
          color: "#0F3B59",
          "::placeholder": {
            color: "#94A3B8",
          },
        },
      },
      classes: {
        base: "pt-3 pb-1 block w-full h-11 px-4 mt-0 bg-white border rounded-xl appearance-none focus:outline-none focus:ring-1 focus:ring-[#0F3B59] focus:border-[#0F3B59] border-[#E2E8F0] hover:border-[#0F3B59]/50 transition-all duration-300 ease-in-out",
      },
    }
  }, [])

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      paymentInfoMap={paymentInfoMap}
      disabled={disabled}
    >
      {selectedPaymentOptionId === paymentProviderId &&
        (stripeReady ? (
          <div className="mt-4 transition-all duration-150 ease-in-out">
            <Text className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {t.checkout.enterCardDetailsFull}
            </Text>
            <CardElement
              options={useOptions as StripeCardElementOptions}
              onChange={(e) => {
                setCardBrand(
                  e.brand && e.brand.charAt(0).toUpperCase() + e.brand.slice(1)
                )
                setError(e.error?.message || null)
                setCardComplete(e.complete)
              }}
            />
          </div>
        ) : (
          <SkeletonCardDetails />
        ))}
    </PaymentContainer>
  )
}
