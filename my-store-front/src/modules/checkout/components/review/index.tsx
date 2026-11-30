"use client"

import { Text } from "@medusajs/ui"
import { useSearchParams } from "next/navigation"

import CheckoutStep from "../checkout-step"
import PaymentButton from "../payment-button"

const Review = ({ cart }: { cart: any }) => {
  const searchParams = useSearchParams()

  const isOpen = searchParams.get("step") === "review"

  const paidByGiftcard =
    cart?.gift_cards && cart?.gift_cards?.length > 0 && cart?.total === 0

  const previousStepsCompleted =
    cart?.shipping_address &&
    (cart?.shipping_methods?.length ?? 0) > 0 &&
    (cart?.payment_collection || paidByGiftcard)

  const summary = (
    <Text className="text-sm text-[#5B7080]">
      Complete address, delivery and payment to review your order.
    </Text>
  )

  return (
    <CheckoutStep
      step={4}
      title="Review & place order"
      isOpen={isOpen}
      isCompleted={false}
      summary={summary}
      data-testid="checkout-review-step"
    >
      {previousStepsCompleted ? (
        <>
          <div className="mb-5 grid grid-cols-1 gap-2 small:grid-cols-3">
            {["Address confirmed", "Delivery selected", "Payment ready"].map(
              (label) => (
                <div
                  key={label}
                  className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F3B59] text-[10px] font-semibold text-white">
                    &#10003;
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5B7080]">
                    {label}
                  </span>
                </div>
              )
            )}
          </div>

          <div className="rounded-xl border border-[#DBA12C]/30 bg-[#FDF3DE] px-4 py-4">
            <Text className="text-sm leading-6 text-[#8A6414]">
              By clicking the Place Order button, you confirm that you have
              read, understand and accept our Terms of Use, Terms of Sale and
              Returns Policy and acknowledge that you have read Medusa
              Store&apos;s Privacy Policy.
            </Text>
          </div>
          <div className="mt-6 flex flex-col items-stretch gap-3 small:flex-row small:items-center small:justify-between">
            <p className="text-xs text-[#5B7080]">
              Your order will be confirmed instantly and securely.
            </p>
            <PaymentButton cart={cart} data-testid="submit-order-button" />
          </div>
        </>
      ) : (
        <Text className="text-sm text-[#5B7080]">
          Please complete the previous steps before placing your order.
        </Text>
      )}
    </CheckoutStep>
  )
}

export default Review
