"use client"

import { RadioGroup } from "@headlessui/react"
import { BRAND_ACTION_BUTTON } from "@lib/brand"
import {
  isMidtrans,
  isStripeLike,
  isXendit,
  paymentInfoMap,
} from "@lib/constants"
import { initiatePaymentSession } from "@lib/data/cart"
import { CreditCard } from "@medusajs/icons"
import { Button, Container, Text } from "@medusajs/ui"
import CheckoutStep from "@modules/checkout/components/checkout-step"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentContainer from "@modules/checkout/components/payment-container"
import dynamic from "next/dynamic"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

const formatPaymentError = (error: unknown) => {
  const raw = error instanceof Error ? error.message : String(error ?? "")

  if (/API_VALIDATION_ERROR|mobile_number|validation/i.test(raw)) {
    return "Some checkout details are missing or invalid for this payment method. Please check your phone number and email, then try again."
  }

  if (/Xendit responded with 4\d\d/i.test(raw)) {
    return "The payment provider rejected the checkout details. Please review them and try again."
  }

  if (/fetch failed|ECONNRESET|timeout|abort|network/i.test(raw)) {
    return "We could not reach the payment service. Please try again."
  }

  return raw || "We could not start the payment session. Please try again."
}

const StripeCardContainer = dynamic(
  () =>
    import(
      "@modules/checkout/components/payment-container/stripe-card-container"
    ).then((module) => module.StripeCardContainer),
  { ssr: false }
)

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: any
  availablePaymentMethods: any[]
}) => {
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession: any) => paymentSession.status === "pending"
  )

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cardBrand, setCardBrand] = useState<string | null>(null)
  const [cardComplete, setCardComplete] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? ""
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)

    if (!isStripeLike(method)) {
      return
    }

    try {
      await initiatePaymentSession(cart, {
        provider_id: method,
      })
    } catch (error: unknown) {
      setError(formatPaymentError(error))
    }
  }

  const paidByGiftcard =
    cart?.gift_cards && cart?.gift_cards?.length > 0 && cart?.total === 0

  const paymentReady =
    (activeSession && cart?.shipping_methods.length !== 0) || paidByGiftcard

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const handleEdit = () => {
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      const shouldInputCard =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession) {
        await initiatePaymentSession(cart, {
          provider_id: selectedPaymentMethod,
        })
        // The server action revalidates the cart cache. Navigating to the
        // review step fetches the fresh cart (including the Snap token), so a
        // separate `router.refresh()` here would only race with the push.
      }

      if (!shouldInputCard) {
        return router.push(
          pathname + "?" + createQueryString("step", "review"),
          {
            scroll: false,
          }
        )
      }
    } catch (error: unknown) {
      setError(formatPaymentError(error))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    setError(null)
  }, [isOpen])

  const summary = paymentReady ? (
    <div className="grid grid-cols-1 gap-3 text-sm small:grid-cols-2">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <Text className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
          Payment method
        </Text>
        <Text
          className="text-sm font-medium text-[#0F3B59]"
          data-testid="payment-method-summary"
        >
          {paidByGiftcard
            ? "Gift card"
            : paymentInfoMap[activeSession?.provider_id]?.title ||
              activeSession?.provider_id}
        </Text>
      </div>
      {!paidByGiftcard && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <Text className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
            Payment details
          </Text>
          <div
            className="flex items-center gap-2 text-sm text-[#5B7080]"
            data-testid="payment-details-summary"
          >
            <Container className="flex h-8 w-fit items-center rounded-lg border border-[#E2E8F0] bg-[#FBFDFE] p-2">
              {paymentInfoMap[selectedPaymentMethod]?.icon || <CreditCard />}
            </Container>
            <Text className="text-[#0F3B59]">
              {isStripeLike(selectedPaymentMethod) && cardBrand
                ? cardBrand
                                : isMidtrans(selectedPaymentMethod) ||
                    isXendit(selectedPaymentMethod)
                  ? "QRIS, e-wallet, virtual account"
                  : "Another step will appear"
}
            </Text>
          </div>
        </div>
      )}
    </div>
  ) : (
    <Text className="text-sm text-[#5B7080]">
      Complete delivery to unlock payment.
    </Text>
  )

  return (
    <CheckoutStep
      step={3}
      title="Payment"
      isOpen={isOpen}
      isCompleted={!!paymentReady}
      onEdit={paymentReady ? handleEdit : undefined}
      summary={summary}
      data-testid="checkout-payment-step"
    >
      <div>
        {!paidByGiftcard && availablePaymentMethods?.length ? (
          <div className="mb-4 flex flex-col">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#0F3B59]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
              Payment options
            </span>
            <span className="mt-1 text-sm text-[#5B7080]">
              Choose how you would like to pay. All transactions are encrypted.
            </span>
          </div>
        ) : null}

        {!paidByGiftcard && availablePaymentMethods?.length ? (
          <RadioGroup
            value={selectedPaymentMethod}
            onChange={(value: string) => setPaymentMethod(value)}
          >
            {availablePaymentMethods.map((paymentMethod) => (
              <div key={paymentMethod.id}>
                {isStripeLike(paymentMethod.id) ? (
                  <StripeCardContainer
                    paymentProviderId={paymentMethod.id}
                    selectedPaymentOptionId={selectedPaymentMethod}
                    paymentInfoMap={paymentInfoMap}
                    setCardBrand={setCardBrand}
                    setError={setError}
                    setCardComplete={setCardComplete}
                  />
                ) : (
                  <PaymentContainer
                    paymentInfoMap={paymentInfoMap}
                    paymentProviderId={paymentMethod.id}
                    selectedPaymentOptionId={selectedPaymentMethod}
                  >
                    {selectedPaymentMethod === paymentMethod.id &&
                    isMidtrans(paymentMethod.id) ? (
                      <Text className="text-xs leading-5 text-[#5B7080]">
                        You will complete payment in the secure Midtrans window
                        after reviewing your order.
                      </Text>
                    ) : null}
                    {selectedPaymentMethod === paymentMethod.id &&
                    isXendit(paymentMethod.id) ? (
                      <Text className="text-xs leading-5 text-[#5B7080]">
                        Your order is created first, then you will be redirected
                        to the secure Xendit invoice page to pay.
                      </Text>
                    ) : null}
                  </PaymentContainer>
                )}
              </div>
            ))}
          </RadioGroup>
        ) : null}

        {paidByGiftcard && (
          <div className="rounded-xl border border-[#DBA12C]/30 bg-[#FDF3DE] px-4 py-4">
            <Text className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6414]">
              Payment method
            </Text>
            <Text
              className="mt-1 text-sm font-medium text-[#0F3B59]"
              data-testid="payment-method-summary"
            >
              Gift card
            </Text>
          </div>
        )}

        <ErrorMessage
          error={error}
          data-testid="payment-method-error-message"
        />

        <div className="mt-6 flex flex-col gap-3 small:flex-row small:items-center small:justify-between">
          <p className="text-xs text-[#5B7080]">
            Your payment details are encrypted and processed securely.
          </p>
          <Button
            size="large"
            className={BRAND_ACTION_BUTTON}
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={
              (isStripeLike(selectedPaymentMethod) && !cardComplete) ||
              (!selectedPaymentMethod && !paidByGiftcard)
            }
            data-testid="submit-payment-button"
          >
            {!activeSession && isStripeLike(selectedPaymentMethod)
              ? "Enter card details"
              : "Continue to review"}
            <span aria-hidden className="ml-2">
              &#8594;
            </span>
          </Button>
        </div>
      </div>
    </CheckoutStep>
  )
}

export default Payment
