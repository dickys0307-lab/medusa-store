"use client"

import { BRAND_ACTION_BUTTON } from "@lib/brand"
import { initiatePaymentSession, placeOrder, retrieveCart } from "@lib/data/cart"
import {
  getMidtransClientKey,
  getMidtransSessionSandbox,
  getMidtransToken,
  isMidtransSandbox,
  loadSnap,
  MIDTRANS_PROVIDER_ID,
} from "@lib/midtrans"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@medusajs/ui"
import React, { useEffect, useState } from "react"
import ErrorMessage from "../error-message"

type MidtransPaymentButtonProps = {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}

const MidtransPaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: MidtransPaymentButtonProps) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [snapReady, setSnapReady] = useState(false)
  const [snapLoadError, setSnapLoadError] = useState<string | null>(null)
  const [tokenLoading, setTokenLoading] = useState(
    () => getMidtransToken(cart) === null
  )
  const tokenRef = React.useRef<string | null>(getMidtransToken(cart))
  const paidRef = React.useRef(false)
  const completingRef = React.useRef(false)
  const recreatedSessionRef = React.useRef<string | null>(null)
  const snapLockRef = React.useRef(false)
  const snapSettledRef = React.useRef(false)
  const snapReleaseTimerRef = React.useRef<number | null>(null)

  const releaseSnapLock = (delayMs = 0) => {
    if (typeof window === "undefined") {
      return
    }

    if (snapReleaseTimerRef.current !== null) {
      window.clearTimeout(snapReleaseTimerRef.current)
      snapReleaseTimerRef.current = null
    }

    snapReleaseTimerRef.current = window.setTimeout(() => {
      snapLockRef.current = false
      snapReleaseTimerRef.current = null
      setSubmitting(false)
    }, delayMs)
  }

  useEffect(() => {
    return () => {
      if (snapReleaseTimerRef.current !== null) {
        window.clearTimeout(snapReleaseTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const directToken = getMidtransToken(cart)
    tokenRef.current = directToken

    if (directToken) {
      setTokenLoading(false)
      return
    }

    let cancelled = false
    setTokenLoading(true)

    retrieveCart(cart.id)
      .then((freshCart) => {
        if (!cancelled) {
          tokenRef.current = getMidtransToken(freshCart)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setTokenLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [cart])

  useEffect(() => {
    const sessionSandbox = getMidtransSessionSandbox(cart)

    if (sessionSandbox === null || sessionSandbox === isMidtransSandbox()) {
      return
    }

    if (recreatedSessionRef.current === cart.id) {
      return
    }

    recreatedSessionRef.current = cart.id
    let cancelled = false
    setTokenLoading(true)

    initiatePaymentSession(cart, { provider_id: MIDTRANS_PROVIDER_ID })
      .then(() => retrieveCart(cart.id))
      .then((freshCart) => {
        if (!cancelled) {
          tokenRef.current = getMidtransToken(freshCart)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setTokenLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [cart])

  useEffect(() => {
    let cancelled = false
    setSnapLoadError(null)

    loadSnap()
      .then(() => {
        if (!cancelled) {
          setSnapReady(true)
        }
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setSnapReady(false)
          setSnapLoadError(
            error?.message ?? "Could not load the Midtrans payment window."
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const finalizeOrder = async () => {
    if (completingRef.current) {
      return
    }

    completingRef.current = true
    setSubmitting(true)
    setErrorMessage(null)
    setStatusMessage("Payment received. Finalizing your order...")

    try {
      await placeOrder(cart.id)
    } catch (error: any) {
      completingRef.current = false
      setSubmitting(false)
      setErrorMessage(
        error?.message ?? "We could not finalize your order. Please try again."
      )
      setStatusMessage(null)

      if (paidRef.current) {
        releaseSnapLock(0)
      }
    }
  }

  const handlePayment = (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault()
    setErrorMessage(null)
    setStatusMessage(null)

    if (snapLockRef.current) {
      return
    }

    if (notReady) {
      return
    }

    if (paidRef.current) {
      void finalizeOrder()
      return
    }

    if (!getMidtransClientKey()) {
      setErrorMessage(
        "Midtrans is not configured. Set NEXT_PUBLIC_MIDTRANS_CLIENT_KEY in the storefront environment."
      )
      return
    }

    const sessionSandbox = getMidtransSessionSandbox(cart)

    if (sessionSandbox !== null && sessionSandbox !== isMidtransSandbox()) {
      if (recreatedSessionRef.current !== cart.id) {
        recreatedSessionRef.current = cart.id
        setTokenLoading(true)
        void initiatePaymentSession(cart, { provider_id: MIDTRANS_PROVIDER_ID })
          .then(() => retrieveCart(cart.id))
          .then((freshCart) => {
            tokenRef.current = getMidtransToken(freshCart)
          })
          .catch(() => {})
          .finally(() => setTokenLoading(false))
      }

      setErrorMessage(
        "Refreshing your Midtrans payment session. Please try again in a moment."
      )
      return
    }

    const token = tokenRef.current ?? getMidtransToken(cart)

    if (!token) {
      setErrorMessage(
        tokenLoading
          ? "Your Midtrans payment session is still being prepared. Please try again in a moment."
          : "Your Midtrans payment session is not ready. Please refresh this page and try again."
      )
      return
    }

    const snap = typeof window !== "undefined" ? window.snap : undefined

    if (!snap || typeof snap.pay !== "function") {
      setSnapReady(false)
      setErrorMessage(
        snapLoadError ?? "Midtrans is still loading. Please try again in a moment."
      )

      void loadSnap()
        .then(() => setSnapReady(true))
        .catch((error: Error) =>
          setSnapLoadError(
            error?.message ?? "Could not load the Midtrans payment window."
          )
        )
      return
    }

    snapLockRef.current = true
    snapSettledRef.current = false
    setSubmitting(true)

    try {
      snap.pay(token, {
        onSuccess: () => {
          if (snapSettledRef.current) {
            return
          }

          snapSettledRef.current = true
          paidRef.current = true
          void finalizeOrder()
        },
        onPending: () => {
          if (snapSettledRef.current) {
            return
          }

          snapSettledRef.current = true
          paidRef.current = true
          void finalizeOrder()
        },
        onError: (result) => {
          if (snapSettledRef.current) {
            return
          }

          snapSettledRef.current = true
          setErrorMessage(
            result?.status_message ??
              "Your payment could not be processed. Please try again."
          )
          releaseSnapLock(750)
        },
        onClose: () => {
          if (snapSettledRef.current) {
            return
          }

          snapSettledRef.current = true
          if (!paidRef.current) {
            setStatusMessage(
              "Payment window closed before completion. Your order has not been placed."
            )
          }

          releaseSnapLock(1200)
        },
      })
    } catch (error: any) {
      const rawMessage =
        error instanceof Error
          ? error.message
          : typeof error?.message === "string"
            ? error.message
            : ""
      const alreadyOpen = /PopupInView|state transition/i.test(rawMessage)

      setErrorMessage(
        alreadyOpen
          ? "The payment window is already open. Please close it before trying again."
          : rawMessage || "Could not open the Midtrans payment window."
      )
      releaseSnapLock(1200)
    }
  }

  const preparingSnap = !snapReady && !snapLoadError
  const preparingToken = tokenLoading && !tokenRef.current
  const preparing = preparingSnap || preparingToken
  const buttonLabel = paidRef.current
    ? "Completing order..."
    : submitting
      ? "Opening Midtrans..."
      : preparing
        ? "Preparing payment..."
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
          data-testid="midtrans-payment-status"
          role="status"
        >
          {statusMessage}
        </p>
      ) : null}
      <ErrorMessage
        error={errorMessage}
        data-testid="midtrans-payment-error-message"
      />
    </>
  )
}

export default MidtransPaymentButton
