/**
 * Options passed to the provider from `medusa-config.ts`.
 */
export type MidtransOptions = {
  /**
   * Midtrans server key (secret). Used for Basic auth and webhook signature.
   * Optional so the backend still boots before the keys are configured; a
   * descriptive error is raised on the first real API call instead.
   */
  serverKey?: string
  /**
   * Midtrans client key. Not used server-side, but forwarded so the storefront
   * can load Snap.js with the matching environment.
   */
  clientKey?: string
  /**
   * `true` (default) targets the Midtrans Sandbox, `false` targets Production.
   * Driven by the `MIDTRANS_SANDBOX` environment variable.
   */
  sandbox?: boolean
  /** Timeout applied to every Midtrans API call, in milliseconds. */
  requestTimeoutMs?: number
}

export type MidtransCustomerDetails = {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
  billing_address?: {
    first_name?: string
    last_name?: string
    email?: string
    phone?: string
    address?: string
    city?: string
    postal_code?: string
    country_code?: string
  }
}

/** Body sent to the Snap `POST /snap/v1/transactions` endpoint. */
export type MidtransSnapTransactionPayload = {
  transaction_details: {
    order_id: string
    gross_amount: number
  }
  item_details?: Array<{
    id: string
    price: number
    quantity: number
    name: string
  }>
  customer_details?: MidtransCustomerDetails
  /** Restrict which payment methods appear in the Snap popup (e.g. `["qris", "gopay", "bca_va"]`). */
  enabled_payments?: string[]
  credit_card?: { secure: boolean }
  expiry?: {
    start_time?: string
    unit: "day" | "hour" | "minute"
    duration: number
  }
  callbacks?: { finish?: string; error?: string; pending?: string }
  custom_field1?: string
  custom_field2?: string
  custom_field3?: string
}

export type MidtransSnapTransactionResponse = {
  token: string
  redirect_url: string
}

/** Response of the Core API `GET /v2/{order_id}/status` endpoint. */
export type MidtransTransactionStatus = {
  transaction_id?: string
  order_id: string
  gross_amount: string
  currency?: string
  payment_type?: string
  transaction_time?: string
  transaction_status: string
  fraud_status?: string
  status_code?: string
  status_message?: string
  [key: string]: unknown
}

/** Notification (webhook) body sent by Midtrans. */
export type MidtransNotificationPayload = {
  transaction_id?: string
  order_id?: string
  gross_amount?: string
  status_code?: string
  signature_key?: string
  transaction_status?: string
  fraud_status?: string
  payment_type?: string
  [key: string]: unknown
}
