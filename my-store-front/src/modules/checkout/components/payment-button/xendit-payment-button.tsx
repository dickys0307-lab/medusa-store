"use client"

import { BRAND_ACTION_BUTTON } from "@lib/brand"
import {
  initiatePaymentSession,
  placeOrderForXendit,
  retrieveCart,
} from "@lib/data/cart"
import {
  getXenditInvoiceUrl,
  getXenditSessionId,
  XENDIT_PROVIDER_ID,
} from "@lib/xendit"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@medusajs/ui"
import React, { useEffect, useState } from "react"
import ErrorMessage from "../error-message"

type XenditPaymentButtonProps = {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}

const formatPaymentError = (error: unknown) => {
  const raw = error instanceof Error ? error.message : String(error ?? "")

  if (/API_VALIDATION_ERROR|mobile_number|validation/i.test(raw)) {
    return "Xendit rejected the payment details. Please check your phone number and email, then try again."
  }

  if (/Xendit responded with 4\d\d/i.test(raw)) {
    return "Xendit rejected the payment details. Please review your checkout information and try again."
  }

  if (/fetch failed|ECONNRESET|timeout|abort|network/i.test(raw)) {
    return "We could not reach the payment service. Please try again."
  }

  return raw || "We could not start your Xendit payment. Please try again."
}

const XenditPaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: XenditPaymentButtonProps) => {
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(() =>
    getXenditInvoiceUrl(cart)
  )
  const [sessionId, setSessionId] = useState<string | null>(() =>
    getXenditSessionId(cart)
  )
  const [submitting, setSubmitting] = useState(false)
  const [preparing, setPreparing] = useState(() => !getXenditInvoiceUrl(cart))
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const hasTriggeredRef = React.useRef(false)
  const initRef = React.useRef(false)

  useEffect(() => {
    const directUrl = getXenditInvoiceUrl(cart)

    if (directUrl) {
      setInvoiceUrl(directUrl)
      setSessionId(getXenditSessionId(cart))
      setPreparing(false)
      return
    }

    if (initRef.current) {
      return
    }

    initRef.current = true
    let cancelled = false
    setPreparing(true)

    initiatePaymentSession(cart, { provider_id: XENDIT_PROVIDER_ID })
      .then(() => retrieveCart(cart.id))
      .then((freshCart) => {
        if (cancelled) {
          return
        }

        setInvoiceUrl(getXenditInvoiceUrl(freshCart))
        setSessionId(getXenditSessionId(freshCart))
      })
      .catch((error) => {
        if (cancelled) {
          return
        }

        setErrorMessage(formatPaymentError(error))
        initRef.current = false
      })
      .finally(() => {
        if (!cancelled) {
          setPreparing(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [cart, retryCount])

  const retryInit = () => {
    setErrorMessage(null)
    setStatusMessage(null)
    initRef.current = false
    setRetryCount((count) => count + 1)
  }

  const rememberSession = (orderId?: string) => {
    if (!sessionId || typeof window === "undefined") {
      return
    }

    try {
      window.localStorage.setItem(
        `xendit:session:${sessionId}`,
        JSON.stringify({
          orderId: orderId ?? null,
          status: orderId ? "success" : "pending",
          cartId: cart.id,
        })
      )
    } catch {
      // localStorage is optional; the store API route is the source of truth.
    }
  }

  const handlePayment = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    setErrorMessage(null)
    setStatusMessage(null)

    if (notReady || submitting || preparing || hasTriggeredRef.current) {
      return
    }

    if (!invoiceUrl || !sessionId) {
      retryInit()
      return
    }

    hasTriggeredRef.current = true
    setSubmitting(true)
    setStatusMessage("Creating your order. You will be redirected to Xendit...")
    rememberSession()

    try {
      const result = await placeOrderForXendit(cart.id)
      rememberSession(result.orderId)
      window.location.assign(invoiceUrl)
    } catch (error: unknown) {
      setSubmitting(false)
      setStatusMessage(null)
      setErrorMessage(formatPaymentError(error))
      window.setTimeout(() => {
        hasTriggeredRef.current = false
      }, 800)
    }
  }

  const buttonLabel = submitting
    ? "Placing order..."
    : preparing
      ? "Preparing payment..."
      : errorMessage && !invoiceUrl
        ? "Retry payment setup"
        : "Place order"

  return (
    <>
      <Button
        type="button"
        disabled={notReady || submitting || preparing}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        className={BRAND_ACTION_BUTTON}
        data-testid={dataTestId}
      >
        {buttonLabel}
        <span aria-hidden className="ml-2">
          &#8594;
        </span>
      </Button>
      {statusMessage && !errorMessage ? (
        <p
          className="mt-2 text-xs text-[#5B7080]"
          data-testid="xendit-payment-status"
          role="status"
        >
          {statusMessage}
        </p>
      ) : null}
      <ErrorMessage
        error={errorMessage}
        data-testid="xendit-payment-error-message"
      />
      {errorMessage && !invoiceUrl ? (
        <button
          type="button"
          className="mt-2 text-xs font-semibold text-[#0F3B59] underline"
          onClick={retryInit}
          data-testid="xendit-payment-retry"
        >
          Try again
        </button>
      ) : null}
    </>
  )
}

export default XenditPaymentButton
