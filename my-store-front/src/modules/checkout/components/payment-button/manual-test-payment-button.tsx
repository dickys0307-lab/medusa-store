"use client"

import { BRAND_ACTION_BUTTON } from "@lib/brand"
import { placeOrder } from "@lib/data/cart"
import { Button } from "@medusajs/ui"
import { useState } from "react"
import ErrorMessage from "../error-message"

type ManualTestPaymentButtonProps = {
  notReady: boolean
  "data-testid"?: string
}

const ManualTestPaymentButton = ({
  notReady,
  "data-testid": dataTestId,
}: ManualTestPaymentButtonProps) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(err.message)
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const handlePayment = () => {
    setSubmitting(true)

    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        className={BRAND_ACTION_BUTTON}
        data-testid={dataTestId}
      >
        Place order
        <span aria-hidden className="ml-2">
          &#8594;
        </span>
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default ManualTestPaymentButton
