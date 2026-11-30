import { Radio as RadioGroupOption } from "@headlessui/react"
import { Text, clx } from "@medusajs/ui"
import React, { type JSX } from "react"

import Radio from "@modules/common/components/radio"

import { isManual } from "@lib/constants"
import PaymentTest from "../payment-test"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  paymentInfoMap: Record<string, { title: string; icon: JSX.Element }>
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  paymentInfoMap,
  children,
}) => {
  const isDevelopment = process.env.NODE_ENV === "development"

  return (
    <RadioGroupOption
      key={paymentProviderId}
      value={paymentProviderId}
      disabled={disabled}
      className={clx(
        "group mb-2 flex cursor-pointer flex-col gap-y-2 rounded-xl border px-4 py-4 text-sm transition-all duration-200",
        {
          "border-[#0F3B59] bg-[#F8FBFF] shadow-[0_14px_30px_-26px_rgba(15,59,89,0.5)] ring-1 ring-[#0F3B59]":
            selectedPaymentOptionId === paymentProviderId,
          "border-[#E2E8F0] bg-white hover:border-[#0F3B59]/40 hover:shadow-[0_14px_30px_-30px_rgba(15,59,89,0.4)]":
            selectedPaymentOptionId !== paymentProviderId,
        }
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-x-3">
          <Radio checked={selectedPaymentOptionId === paymentProviderId} />
          <Text className="text-sm font-medium text-[#0F3B59]">
            {paymentInfoMap[paymentProviderId]?.title || paymentProviderId}
          </Text>
          {isManual(paymentProviderId) && isDevelopment && (
            <PaymentTest className="hidden small:block" />
          )}
        </div>
        <span className="justify-self-end rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#0F3B59]">
          {paymentInfoMap[paymentProviderId]?.icon}
        </span>
      </div>
      {isManual(paymentProviderId) && isDevelopment && (
        <PaymentTest className="small:hidden text-[10px]" />
      )}
      {children}
    </RadioGroupOption>
  )
}

export default PaymentContainer
