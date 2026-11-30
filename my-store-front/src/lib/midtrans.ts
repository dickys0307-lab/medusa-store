import type { HttpTypes } from "@medusajs/types"

export const MIDTRANS_PROVIDER_ID = "pp_midtrans_midtrans"

export type SnapPayResult = {
  status_code?: string
  status_message?: string
  transaction_id?: string
  order_id?: string
  gross_amount?: string
  payment_type?: string
  transaction_time?: string
  transaction_status?: string
  fraud_status?: string
  [key: string]: unknown
}

export type SnapCallbacks = {
  onSuccess?: (result: SnapPayResult) => void
  onPending?: (result: SnapPayResult) => void
  onError?: (result: SnapPayResult) => void
  onClose?: () => void
}

export type SnapInstance = {
  pay: (token: string, callbacks?: SnapCallbacks) => void
}

declare global {
  interface Window {
    snap?: SnapInstance
  }
}

/**
 * `NEXT_PUBLIC_*` values must be read with a static property access so Next.js
 * can inline them into the client bundle.
 */
export const getMidtransClientKey = (): string => {
  return process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim() ?? ""
}

export const isMidtransSandbox = (): boolean => {
  const value = process.env.NEXT_PUBLIC_MIDTRANS_SANDBOX

  if (typeof value !== "string" || value.trim().length === 0) {
    return true
  }

  return value.trim().toLowerCase() !== "false"
}

export const getSnapScriptUrl = (): string => {
  return isMidtransSandbox()
    ? "https://app.sandbox.midtrans.com/snap/snap.js"
    : "https://app.midtrans.com/snap/snap.js"
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null
}

const getSessionData = (
  session: HttpTypes.StorePaymentSession | undefined
): Record<string, unknown> | null => {
  if (!session) {
    return null
  }

  if (isRecord(session.data)) {
    return session.data
  }

  if (typeof session.data === "string") {
    try {
      const parsed = JSON.parse(session.data)
      return isRecord(parsed) ? parsed : null
    } catch {
      return null
    }
  }

  return null
}

const readToken = (data: Record<string, unknown> | null): string | null => {
  if (!data) {
    return null
  }

  const token = data.token ?? (isRecord(data.data) ? data.data.token : null)

  return typeof token === "string" && token.trim().length > 0
    ? token.trim()
    : null
}

const getSessionToken = (
  session: HttpTypes.StorePaymentSession | undefined
): string | null => readToken(getSessionData(session))

export const getMidtransPaymentSession = (
  cart: HttpTypes.StoreCart | null | undefined
): HttpTypes.StorePaymentSession | null => {
  const sessions = cart?.payment_collection?.payment_sessions ?? []

  const midtransSessions = sessions.filter(
    (session) => session.provider_id === MIDTRANS_PROVIDER_ID
  )

  return (
    midtransSessions.find((session) => {
      const token = getSessionToken(session)
      return token !== null && session.status === "pending"
    }) ??
    midtransSessions.find((session) => getSessionToken(session) !== null) ??
    midtransSessions[0] ??
    null
  )
}

export const getMidtransToken = (
  cart: HttpTypes.StoreCart | null | undefined
): string | null => {
  return getSessionToken(getMidtransPaymentSession(cart) ?? undefined)
}

/**
 * Returns the Midtrans environment stored on the active payment session, if
 * available. A token created in Sandbox cannot be paid with the Production
 * Snap.js (and vice versa).
 */
export const getMidtransSessionSandbox = (
  cart: HttpTypes.StoreCart | null | undefined
): boolean | null => {
  const data = getSessionData(getMidtransPaymentSession(cart) ?? undefined)

  if (!data) {
    return null
  }

  if (typeof data.sandbox === "boolean") {
    return data.sandbox
  }

  if (typeof data.environment === "string") {
    const environment = data.environment.toLowerCase()

    if (environment === "production") {
      return false
    }

    if (environment === "sandbox") {
      return true
    }
  }

  return null
}

/**
 * Snap.js is loaded with `next/script` (afterInteractive), so it may not be
 * ready yet on the first click. This loader waits for that script or injects
 * it as a fallback, so `snap.pay` can be called synchronously from a click
 * handler (important: an `await` before `snap.pay` can make browsers treat the
 * popup as not user-initiated).
 */
const SNAP_LOAD_TIMEOUT_MS = 15_000
let snapPromise: Promise<SnapInstance> | null = null

const waitForWindowSnap = (timeoutMs: number): Promise<SnapInstance> => {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Midtrans Snap.js can only be loaded in the browser."))
      return
    }

    if (window.snap) {
      resolve(window.snap)
      return
    }

    const startedAt = Date.now()
    const interval = window.setInterval(() => {
      if (window.snap) {
        window.clearInterval(interval)
        resolve(window.snap)
        return
      }

      if (Date.now() - startedAt >= timeoutMs) {
        window.clearInterval(interval)
        reject(new Error("Midtrans Snap.js did not finish loading."))
      }
    }, 100)
  })
}

export const loadSnap = (): Promise<SnapInstance> => {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Midtrans Snap.js can only be loaded in the browser.")
    )
  }

  if (window.snap) {
    return Promise.resolve(window.snap)
  }

  if (snapPromise) {
    return snapPromise
  }

  const clientKey = getMidtransClientKey()

  if (!clientKey) {
    return Promise.reject(
      new Error(
        "NEXT_PUBLIC_MIDTRANS_CLIENT_KEY is not configured in the storefront."
      )
    )
  }

  const scriptUrl = getSnapScriptUrl()
  const existing = document.getElementById(
    "midtrans-snap"
  ) as HTMLScriptElement | null

  snapPromise = new Promise<SnapInstance>((resolve, reject) => {
    if (existing) {
      // The layout has already added the script tag (or is loading it).
      waitForWindowSnap(SNAP_LOAD_TIMEOUT_MS).then(resolve).catch(reject)
      return
    }

    const script = document.createElement("script")
    script.id = "midtrans-snap"
    script.src = scriptUrl
    script.async = true
    script.setAttribute("data-client-key", clientKey)
    script.onload = () => {
      if (window.snap) {
        resolve(window.snap)
        return
      }

      reject(
        new Error("Midtrans Snap.js loaded but `window.snap` is unavailable.")
      )
    }
    script.onerror = () => {
      reject(new Error("Failed to load Midtrans Snap.js. Check your network."))
    }

    document.body.appendChild(script)
  }).catch((error: Error) => {
    // Allow a retry after a transient failure.
    snapPromise = null
    throw error
  })

  return snapPromise
}

/** @deprecated Use `loadSnap()` and call `snap.pay` inside the click handler. */
export const waitForSnap = async (
  timeoutMs = 10_000
): Promise<SnapInstance | null> => {
  try {
    return await Promise.race([
      loadSnap(),
      new Promise<never>((_, reject) =>
        window.setTimeout(
          () => reject(new Error("Midtrans Snap.js load timed out.")),
          timeoutMs
        )
      ),
    ])
  } catch {
    return null
  }
}
