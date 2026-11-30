import type { HttpTypes } from "@medusajs/types"

export const XENDIT_PROVIDER_ID = "pp_xendit_xendit"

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

const readDataString = (
  data: Record<string, unknown> | null,
  key: string
): string | null => {
  const value = data?.[key]

  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null
}

export const getXenditPaymentSession = (
  cart: HttpTypes.StoreCart | null | undefined
): HttpTypes.StorePaymentSession | null => {
  const sessions = cart?.payment_collection?.payment_sessions ?? []

  const xenditSessions = sessions.filter(
    (session) => session.provider_id === XENDIT_PROVIDER_ID
  )

  return (
    xenditSessions.find((session) => {
      const data = getSessionData(session)
      return (
        session.status === "pending" &&
        readDataString(data, "invoice_url") !== null
      )
    }) ??
    xenditSessions.find(
      (session) => readDataString(getSessionData(session), "invoice_url") !== null
    ) ??
    xenditSessions[0] ??
    null
  )
}

export const getXenditInvoiceUrl = (
  cart: HttpTypes.StoreCart | null | undefined
): string | null => {
  const session = getXenditPaymentSession(cart)

  if (!session) {
    return null
  }

  const value = readDataString(getSessionData(session), "invoice_url")

  if (!value) {
    return null
  }

  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null
  } catch {
    return null
  }
}

export const getXenditSessionId = (
  cart: HttpTypes.StoreCart | null | undefined
): string | null => {
  const session = getXenditPaymentSession(cart)
  const data = getSessionData(session ?? undefined)

  return (
    readDataString(data, "session_id") ??
    readDataString(data, "external_id") ??
    session?.id ??
    null
  )
}
