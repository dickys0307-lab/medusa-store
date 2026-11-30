import { ensureMidtransEnv, readEnv } from "../midtrans/env"
import { ensureXenditEnv } from "../xendit/env"

/**
 * Thin payment helpers for the membership checkout.
 *
 * These reuse the exact Midtrans / Xendit configuration already wired into the
 * backend (`MIDTRANS_SERVER_KEY`, `XENDIT_SECRET_KEY`, sandbox flags, store
 * URL) so memberships are charged through the same real payment channels the
 * product checkout uses — without touching the existing payment providers.
 */

ensureMidtransEnv()
ensureXenditEnv()

const MIDTRANS_SNAP_URL = {
  sandbox: "https://app.sandbox.midtrans.com/snap/v1/transactions",
  production: "https://app.midtrans.com/snap/v1/transactions",
}

const MIDTRANS_CORE_URL = {
  sandbox: "https://api.sandbox.midtrans.com",
  production: "https://api.midtrans.com",
}

const XENDIT_API_BASE_URL = "https://api.xendit.co"

const MIDTRANS_ENABLED_PAYMENTS = [
  "gopay",
  "shopeepay",
  "other_qris",
  "bca_va",
  "bni_va",
  "bri_va",
  "mandiri_bill",
  "permata_va",
]

export type MembershipCustomer = {
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
}

const isSandbox = (): boolean =>
  (readEnv("MIDTRANS_SANDBOX") ?? "true").toLowerCase() !== "false"

const storeUrl = (): string =>
  (
    readEnv("XENDIT_STORE_URL") ??
    process.env.STOREFRONT_URL ??
    "http://localhost:8000"
  ).replace(/\/$/, "")

const basicAuth = (secret: string): string =>
  `Basic ${Buffer.from(`${secret}:`).toString("base64")}`

const requestJson = async <T>(
  url: string,
  init: RequestInit,
  timeoutMs = 15000
): Promise<T> => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, { ...init, signal: controller.signal })
    const text = await response.text()

    let parsed: any = {}
    if (text) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = {}
      }
    }

    if (!response.ok) {
      const message =
        parsed?.status_message ??
        parsed?.message ??
        (Array.isArray(parsed?.error_messages)
          ? parsed.error_messages.join(", ")
          : parsed?.error_messages) ??
        text ??
        `HTTP ${response.status}`

      throw new Error(`Payment request failed (${response.status}): ${message}`)
    }

    return parsed as T
  } finally {
    clearTimeout(timeout)
  }
}

export type MidtransCharge = {
  reference: string
  token: string | null
  redirectUrl: string | null
}

/** Creates a Midtrans Snap transaction for a membership purchase. */
export const createMidtransMembershipCharge = async (input: {
  reference: string
  amount: number
  customer?: MembershipCustomer
  planName: string
}): Promise<MidtransCharge> => {
  const serverKey = readEnv("MIDTRANS_SERVER_KEY")

  if (!serverKey) {
    throw new Error(
      "[membership] MIDTRANS_SERVER_KEY belum dikonfigurasi di backend."
    )
  }

  const customer = input.customer ?? {}
  const base = storeUrl()

  const payload: Record<string, unknown> = {
    transaction_details: {
      order_id: input.reference,
      gross_amount: Math.round(input.amount),
    },
    item_details: [
      {
        id: "membership",
        name: input.planName.slice(0, 50),
        price: Math.round(input.amount),
        quantity: 1,
      },
    ],
    enabled_payments: MIDTRANS_ENABLED_PAYMENTS,
    credit_card: { secure: true },
    callbacks: {
      finish: `${base}/membership?status=success&ref=${encodeURIComponent(
        input.reference
      )}`,
    },
  }

  if (customer.email || customer.first_name || customer.phone) {
    payload.customer_details = {
      first_name: customer.first_name ?? undefined,
      last_name: customer.last_name ?? undefined,
      email: customer.email ?? undefined,
      phone: customer.phone ?? undefined,
    }
  }

  const snap = await requestJson<{ token: string; redirect_url: string }>(
    isSandbox() ? MIDTRANS_SNAP_URL.sandbox : MIDTRANS_SNAP_URL.production,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: basicAuth(serverKey),
      },
      body: JSON.stringify(payload),
    }
  )

  return {
    reference: input.reference,
    token: snap?.token ?? null,
    redirectUrl: snap?.redirect_url ?? null,
  }
}

/** Reads the Midtrans transaction status for a membership reference. */
export const fetchMidtransTransactionStatus = async (
  reference: string
): Promise<{ transactionStatus: string; fraudStatus: string } | null> => {
  const serverKey = readEnv("MIDTRANS_SERVER_KEY")

  if (!serverKey) {
    return null
  }

  const base = isSandbox() ? MIDTRANS_CORE_URL.sandbox : MIDTRANS_CORE_URL.production

  try {
    const status = await requestJson<{
      transaction_status: string
      fraud_status: string
    }>(`${base}/v2/${encodeURIComponent(reference)}/status`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: basicAuth(serverKey),
      },
    })

    return {
      transactionStatus: String(status?.transaction_status ?? "").toLowerCase(),
      fraudStatus: String(status?.fraud_status ?? "").toLowerCase(),
    }
  } catch {
    return null
  }
}

export type XenditCharge = {
  reference: string
  invoiceId: string | null
  invoiceUrl: string | null
}

/** Creates a Xendit invoice for a membership purchase. */
export const createXenditMembershipCharge = async (input: {
  reference: string
  amount: number
  customer?: MembershipCustomer
  planName: string
}): Promise<XenditCharge> => {
  const secretKey = readEnv("XENDIT_SECRET_KEY")

  if (!secretKey) {
    throw new Error(
      "[membership] XENDIT_SECRET_KEY belum dikonfigurasi di backend."
    )
  }

  const customer = input.customer ?? {}
  const base = storeUrl()

  const payload: Record<string, unknown> = {
    external_id: input.reference,
    amount: Math.round(input.amount),
    currency: "IDR",
    description: `Membership ${input.planName}`,
    success_redirect_url: `${base}/membership?status=success&ref=${encodeURIComponent(
      input.reference
    )}`,
    failure_redirect_url: `${base}/membership?status=failed&ref=${encodeURIComponent(
      input.reference
    )}`,
    metadata: { membership_reference: input.reference },
  }

  if (customer.email) {
    payload.payer_email = customer.email
  }

  if (customer.email || customer.first_name) {
    payload.customer = {
      given_names: customer.first_name ?? customer.email ?? "Member",
      surname: customer.last_name ?? undefined,
      email: customer.email ?? undefined,
    }
  }

  const invoice = await requestJson<{ id: string; invoice_url: string }>(
    `${XENDIT_API_BASE_URL}/v2/invoices/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: basicAuth(secretKey),
      },
      body: JSON.stringify(payload),
    }
  )

  return {
    reference: input.reference,
    invoiceId: invoice?.id ?? null,
    invoiceUrl: invoice?.invoice_url ?? null,
  }
}

/** Reads the Xendit invoice status for a membership reference. */
export const fetchXenditInvoiceStatus = async (
  invoiceId: string
): Promise<string | null> => {
  const secretKey = readEnv("XENDIT_SECRET_KEY")

  if (!secretKey || !invoiceId) {
    return null
  }

  try {
    const invoice = await requestJson<{ status: string }>(
      `${XENDIT_API_BASE_URL}/v2/invoices/${encodeURIComponent(invoiceId)}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: basicAuth(secretKey),
        },
      }
    )

    return String(invoice?.status ?? "").toUpperCase()
  } catch {
    return null
  }
}

/** Whether a Midtrans transaction status means the payment succeeded. */
export const isMidtransPaid = (transactionStatus: string): boolean =>
  ["capture", "settlement"].includes(transactionStatus.toLowerCase())

/** Whether a Xendit invoice status means the payment succeeded. */
export const isXenditPaid = (status: string | null): boolean =>
  String(status ?? "").toUpperCase() === "PAID"
