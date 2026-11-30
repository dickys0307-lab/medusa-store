export type XenditOptions = {
  /** Xendit secret API key. Read live from env at call time when possible. */
  secretKey?: string
  /** Value of the `x-callback-token` header expected on Xendit webhooks. */
  webhookToken?: string
  /** Three-letter currency code. Defaults to IDR. */
  currency?: string
  /** Timeout applied to every Xendit API call, in milliseconds. */
  requestTimeoutMs?: number
  /** Full storefront URL used when building invoice redirect URLs. */
  storeUrl?: string
  /** Optional override for the invoice success redirect. */
  successUrl?: string
  /** Optional override for the invoice failure redirect. */
  failureUrl?: string
}

export type XenditCustomer = {
  given_names?: string
  surname?: string
  email?: string
  mobile_number?: string
}

export type XenditCreateInvoicePayload = {
  external_id: string
  amount: number
  currency: string
  description?: string
  payer_email?: string
  success_redirect_url?: string
  failure_redirect_url?: string
  customer?: XenditCustomer
  metadata?: Record<string, string>
}

export type XenditInvoiceStatus =
  | "PENDING"
  | "PAID"
  | "EXPIRED"
  | "FAILED"
  | "CANCELED"

export type XenditInvoice = {
  id: string
  external_id: string
  status: string
  amount: number
  paid_amount?: number
  currency?: string
  invoice_url?: string
  payer_email?: string
  description?: string
  expiry_date?: string
  created?: string
  updated?: string
  payment_method?: string
  success_redirect_url?: string
  failure_redirect_url?: string
  metadata?: Record<string, unknown>
  [key: string]: unknown
}

export type XenditRefund = {
  id: string
  status: string
  invoice_id?: string
  amount: number
  currency?: string
  reason?: string
  reference_id?: string
  [key: string]: unknown
}

export type XenditInvoiceCallback = {
  id?: string
  external_id?: string
  status?: string
  amount?: number | string
  paid_amount?: number | string
  currency?: string
  invoice_url?: string
  [key: string]: unknown
}
