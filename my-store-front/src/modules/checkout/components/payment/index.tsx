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
import { useTranslations } from "@lib/context/locale-context"
import type { Messages } from "@lib/i18n"
import { CreditCard } from "@medusajs/icons"
import { Button, Container, Text } from "@medusajs/ui"
import CheckoutStep from "@modules/checkout/components/checkout-step"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentContainer from "@modules/checkout/components/payment-container"
import dynamic from "next/dynamic"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

const formatPaymentError = (error: unknown, t: Messages) => {
  const raw = error instanceof Error ? error.message : String(error ?? "")

  if (/API_VALIDATION_ERROR|mobile_number|validation/i.test(raw)) {
    return t.checkout.paymentInvalid
  }

  if (/Xendit responded with 4\d\d/i.test(raw)) {
    return t.checkout.paymentRejected
  }

  if (/fetch failed|ECONNRESET|timeout|abort|network/i.test(raw)) {
    return t.checkout.paymentNotReachable
  }

  return raw || t.checkout.paymentStartError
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
  const t = useTranslations()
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
      setError(formatPaymentError(error, t))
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
      setError(formatPaymentError(error, t))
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
          {t.checkout.paymentMethod}
        </Text>
        <Text
          className="text-sm font-medium text-[#0F3B59]"
          data-testid="payment-method-summary"
        >
          {paidByGiftcard
            ? t.checkout.giftCardLabel
            : paymentInfoMap[activeSession?.provider_id]?.title ||
              activeSession?.provider_id}
        </Text>
      </div>
      {!paidByGiftcard && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <Text className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
            {t.checkout.summaryPaymentDetails}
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
                  ? t.checkout.paymentQrisNote
                  : t.checkout.paymentAnotherStep
}
            </Text>
          </div>
        </div>
      )}
    </div>
  ) : (
    <Text className="text-sm text-[#5B7080]">
      {t.checkout.completeDeliveryToUnlock}
    </Text>
  )

  return (
    <CheckoutStep
      step={3}
      title={t.checkout.payment}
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
              {t.checkout.paymentOptions}
            </span>
            <span className="mt-1 text-sm text-[#5B7080]">
              {t.checkout.paymentChoose}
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
                        {t.checkout.paymentMidtransNote}
                      </Text>
                    ) : null}
                    {selectedPaymentMethod === paymentMethod.id &&
                    isXendit(paymentMethod.id) ? (
                      <Text className="text-xs leading-5 text-[#5B7080]">
                        {t.checkout.paymentXenditNote}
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
              {t.checkout.paymentMethod}
            </Text>
            <Text
              className="mt-1 text-sm font-medium text-[#0F3B59]"
              data-testid="payment-method-summary"
            >
              {t.checkout.giftCardLabel}
            </Text>
          </div>
        )}

        <ErrorMessage
          error={error}
          data-testid="payment-method-error-message"
        />

        <div className="mt-6 flex flex-col gap-3 small:flex-row small:items-center small:justify-between">
          <p className="text-xs text-[#5B7080]">
            {t.checkout.paymentSecureNote}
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
              ? t.checkout.enterCardDetails
              : t.checkout.continueToReview}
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
