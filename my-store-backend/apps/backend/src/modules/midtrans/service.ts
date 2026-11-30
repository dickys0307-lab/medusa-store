import { createHash, timingSafeEqual } from "crypto"

import {
  AbstractPaymentProvider,
  BigNumber,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  BigNumberInput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  Logger,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"

import {
  describeMidtransEnv,
  ensureMidtransEnv,
  isMidtransServerKeyConfigured,
  normalizeEnvValue,
  readEnv,
} from "./env"
import type {
  MidtransNotificationPayload,
  MidtransOptions,
  MidtransSnapTransactionPayload,
  MidtransSnapTransactionResponse,
  MidtransTransactionStatus,
} from "./types"

type InjectedDependencies = {
  logger?: Logger
}

type MidtransPaymentContext = InitiatePaymentInput["context"]

// Load env files as early as possible. Provider options are only a snapshot
// taken by `medusa-config.ts`, so the service must not depend on that load
// order to see MIDTRANS_* variables.
ensureMidtransEnv()

const SNAP_BASE_URL = {
  sandbox: "https://app.sandbox.midtrans.com",
  production: "https://app.midtrans.com",
}

const CORE_API_BASE_URL = {
  sandbox: "https://api.sandbox.midtrans.com",
  production: "https://api.midtrans.com",
}

const DEFAULT_TIMEOUT_MS = 15_000

/**
 * Payment channels that are always offered to Indonesian customers. Sent
 * explicitly on every Snap transaction so the popup never fails with
 * "No payment channels available" when the Midtrans dashboard toggles are out
 * of sync with the environment that actually created the transaction.
 */
const DEFAULT_ENABLED_PAYMENTS = [
  "gopay",
  "shopeepay",
  "other_qris",
  "bca_va",
  "bni_va",
  "bri_va",
  "mandiri_bill",
  "permata_va",
]

const PAID_TRANSACTION_STATUSES = [
  "capture",
  "settlement",
  "refund",
  "partial_refund",
  "chargeback",
  "partial_chargeback",
]

const readBoolEnv = (key: string, fallback: boolean): boolean => {
  const value = readEnv(key)
  return value === undefined ? fallback : value.toLowerCase() !== "false"
}

class MidtransHttpError extends MedusaError {
  readonly statusCode: number

  constructor(statusCode: number, message: string) {
    super(MedusaError.Types.UNEXPECTED_STATE, message)
    this.statusCode = statusCode
  }
}

/**
 * Custom Midtrans payment provider for Medusa v2 (no third-party plugin).
 *
 * Flow:
 * 1. `initiatePayment` creates a Snap transaction and stores the Snap `token`
 *    in the payment session's `data`, so the Next.js storefront can open the
 *    Snap popup (QRIS, GoPay, BCA/Mandiri VA, ...).
 * 2. `authorizePayment` (called when the cart is completed) reads the
 *    transaction status from Midtrans and maps it to a Medusa status.
 * 3. Midtrans calls the webhook endpoint `/hooks/payment/pp_midtrans_midtrans`,
 *    which is handled by `getWebhookActionAndData` below. A `settlement` /
 *    `capture` notification marks the Medusa payment as captured.
 */
class MidtransPaymentProviderService extends AbstractPaymentProvider<MidtransOptions> {
  static identifier = "midtrans"

  protected readonly options_: MidtransOptions
  protected readonly logger_: Logger

  static validateOptions(options: MidtransOptions): void {
    // Warn instead of throwing so the application still boots before the
    // Midtrans keys are configured. Any real API call then fails with a clear,
    // descriptive error instead of a cryptic boot crash.
    //
    // `process.env` is checked as well, because the value in `medusa-config.ts`
    // is only a snapshot taken when the config module was loaded.
    ensureMidtransEnv()

    const summary = describeMidtransEnv(options)

    if (!isMidtransServerKeyConfigured(options)) {
      console.warn(
        `[midtrans] MIDTRANS_SERVER_KEY is missing or empty. ${summary} ` +
          "Add MIDTRANS_SERVER_KEY to apps/backend/.env and restart Medusa."
      )
      return
    }

    console.info(`[midtrans] configuration ready. ${summary}`)
  }

  constructor(container: InjectedDependencies, options: MidtransOptions) {
    super(container, options)

    this.options_ = options ?? ({} as MidtransOptions)
    this.logger_ = container?.logger ?? (console as unknown as Logger)
  }

  /**
   * Medusa resolves the provider options a single time, when the module is
   * loaded. A key that is added to `.env` afterwards would therefore stay
   * `undefined` until a full process restart. Reading `process.env` lazily on
   * every call keeps the provider working without relying on that snapshot.
   */
  private get serverKey(): string {
    return (
      readEnv("MIDTRANS_SERVER_KEY") ??
      normalizeEnvValue(this.options_?.serverKey) ??
      ""
    )
  }

  private get clientKey(): string {
    return (
      readEnv("MIDTRANS_CLIENT_KEY") ??
      normalizeEnvValue(this.options_?.clientKey) ??
      ""
    )
  }

  // ---------------------------------------------------------------------------
  // Session lifecycle
  // ---------------------------------------------------------------------------

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    const { amount, currency_code, data, context } = input

    // Medusa always passes the payment session id as `session_id`. Reusing it as
    // the Midtrans `order_id` lets the webhook resolve the session later on.
    // `session_id` deliberately wins over any client-provided `order_id` so the
    // mapping can never be overwritten.
    const sessionId = this.readString(data?.session_id)
    const providedOrderId = this.readString(data?.order_id)
    const orderId = sessionId ?? providedOrderId ?? `midtrans-${Date.now()}`

    if (!sessionId) {
      this.logger_.warn(
        `[midtrans] No session_id received while initiating payment; using "${orderId}" as the Midtrans order id. Webhook reconciliation may fail.`
      )
    }

    const grossAmount = this.toMidtransAmount(amount, currency_code)
    const payload = this.buildSnapPayload(orderId, grossAmount, context, data)
    const snap = await this.createSnapTransaction(payload)

    return {
      id: snap.token,
      status: PaymentSessionStatus.PENDING,
      data: {
        ...data,
        session_id: sessionId ?? orderId,
        order_id: orderId,
        token: snap.token,
        redirect_url: snap.redirect_url,
        gross_amount: grossAmount,
        amount: grossAmount,
        ...this.environmentSnapshot(currency_code),
      },
    }
  }

  async updatePayment(
    input: UpdatePaymentInput
  ): Promise<UpdatePaymentOutput> {
    const { data, amount, currency_code, context } = input
    const orderId = this.resolveOrderId(data)

    if (!orderId) {
      throw this.buildError(
        "Cannot update the Midtrans session: the order id is missing from the payment session data."
      )
    }

    const nextAmount = this.toMidtransAmount(amount, currency_code)
    const previousAmount = this.toNumber(data?.gross_amount ?? data?.amount)

    // `MIDTRANS_SANDBOX` is read live from the runtime config, so it can change
    // between requests. A Snap token is bound to the environment that created
    // it, so any session carrying a token from a different environment must be
    // rebuilt instead of reused.
    const environmentChanged = !this.sessionMatchesCurrentEnvironment(data)

    let existing: MidtransTransactionStatus | null = null
    try {
      existing = await this.fetchTransactionStatus(orderId, true)
    } catch (error) {
      this.logger_.warn(
        `[midtrans] Could not read the status of order ${orderId} before updating it: ${
          (error as Error)?.message
        }`
      )
    }

    // Never regenerate a transaction that is already paid: Midtrans would reject
    // the duplicate order id and the customer must not be charged twice.
    if (existing && this.isPaidTransaction(existing.transaction_status)) {
      return {
        data: { ...data, ...existing },
        status: this.mapTransactionStatus(existing),
      }
    }

    // Reuse the existing Snap token only while it is still valid: the amount is
    // unchanged AND the token was created in the currently active environment.
    // Anything else (amount change, environment switch, missing token) forces a
    // fresh token so a stale session is never handed back to the storefront.
    if (
      !environmentChanged &&
      previousAmount !== null &&
      previousAmount === nextAmount &&
      this.readString(data?.token)
    ) {
      return {
        data: { ...data, ...this.environmentSnapshot(currency_code) },
        status: PaymentSessionStatus.PENDING,
      }
    }

    if (environmentChanged) {
      this.logger_.info(
        `[midtrans] Regenerating the Snap token for order ${orderId}: the stored session belongs to a different Midtrans environment.`
      )
    }

    try {
      // Midtrans can't mutate an existing Snap transaction, so expire the stale
      // one and regenerate the token for the same order id.
      if (existing) {
        await this.expireTransaction(orderId)
      }

      const snap = await this.createSnapTransaction(
        this.buildSnapPayload(orderId, nextAmount, context, data)
      )

      return {
        data: {
          ...data,
          order_id: orderId,
          token: snap.token,
          redirect_url: snap.redirect_url,
          gross_amount: nextAmount,
          amount: nextAmount,
          ...this.environmentSnapshot(currency_code),
        },
        status: PaymentSessionStatus.PENDING,
      }
    } catch (error) {
      // A paid/expired transaction can't be regenerated. Keep the existing data
      // so checkout still proceeds instead of hard-failing.
      this.logger_.warn(
        `[midtrans] Could not regenerate Snap token for order ${orderId}: ${
          (error as Error)?.message
        }`
      )
      return { data, status: PaymentSessionStatus.PENDING }
    }
  }

  async deletePayment(
    input: DeletePaymentInput
  ): Promise<DeletePaymentOutput> {
    return this.cancelPayment(input)
  }

  // ---------------------------------------------------------------------------
  // Authorization / capture / cancel
  // ---------------------------------------------------------------------------

  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    try {
      const status = await this.getPaymentStatus(input)
      return { status: status.status, data: status.data }
    } catch (error) {
      // Don't block the checkout if Midtrans is briefly unreachable: create the
      // order as "awaiting" and let the webhook reconcile it once it arrives.
      this.logger_.warn(
        `[midtrans] Could not read the transaction status while authorizing: ${
          (error as Error)?.message
        }`
      )
      return {
        data: input.data,
        status: PaymentSessionStatus.PENDING_AUTHORIZATION,
      }
    }
  }

  async capturePayment(
    input: CapturePaymentInput
  ): Promise<CapturePaymentOutput> {
    const orderId = this.resolveOrderId(input.data)

    if (!orderId) {
      throw this.buildError(
        "Cannot capture the Midtrans transaction: the order id is missing."
      )
    }

    try {
      const result = await this.request<MidtransTransactionStatus>(
        `${this.coreApiUrl}/v2/${orderId}/capture`,
        { method: "POST", body: JSON.stringify({}) }
      )

      return { data: { ...input.data, ...result } }
    } catch (error) {
      // QRIS / GoPay / VA settle automatically, so an explicit capture returns an
      // error. Fall back to the current status so a manual admin capture succeeds.
      this.logger_.warn(
        `[midtrans] Capture request for order ${orderId} was rejected, falling back to the current status: ${
          (error as Error)?.message
        }`
      )

      const status = await this.fetchTransactionStatus(orderId, true)
      return {
        data: status ? { ...input.data, ...status } : input.data,
      }
    }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const orderId = this.resolveOrderId(input.data)

    if (!orderId) {
      return { data: input.data }
    }

    try {
      const result = await this.request<MidtransTransactionStatus>(
        `${this.coreApiUrl}/v2/${orderId}/cancel`,
        { method: "POST", body: JSON.stringify({}) }
      )

      return { data: { ...input.data, ...result } }
    } catch (error) {
      // Already captured/settled transactions can't be cancelled — swallow the
      // error so the admin action doesn't hard-fail.
      this.logger_.warn(
        `[midtrans] Could not cancel order ${orderId}: ${(error as Error)?.message}`
      )
      return { data: input.data }
    }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const orderId = this.resolveOrderId(input.data)

    if (!orderId) {
      throw this.buildError(
        "Cannot refund the Midtrans transaction: the order id is missing."
      )
    }

    const currencyCode = (input.data?.currency_code as string) ?? "idr"

    try {
      await this.request(`${this.coreApiUrl}/v2/${orderId}/refund`, {
        method: "POST",
        body: JSON.stringify({
          refund_key: `${orderId}-${Date.now()}`,
          amount: this.toMidtransAmount(input.amount, currencyCode),
          reason: "Refund requested from Medusa admin",
        }),
      })
    } catch (error) {
      throw this.buildError(
        `Failed to refund Midtrans order ${orderId}: ${
          (error as Error)?.message
        }`
      )
    }

    return { data: { ...input.data, refunded: true } }
  }

  // ---------------------------------------------------------------------------
  // Status
  // ---------------------------------------------------------------------------

  async retrievePayment(
    input: RetrievePaymentInput
  ): Promise<RetrievePaymentOutput> {
    const orderId = this.resolveOrderId(input.data)

    if (!orderId) {
      throw this.buildError(
        "Cannot retrieve the Midtrans transaction: the order id is missing."
      )
    }

    const status = await this.fetchTransactionStatus(orderId)

    if (!status) {
      throw this.buildError(
        `Midtrans transaction for order ${orderId} could not be found.`
      )
    }

    return { data: { ...input.data, ...status } }
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    const orderId = this.resolveOrderId(input.data)

    if (!orderId) {
      throw this.buildError(
        "Cannot read the Midtrans status: the order id is missing."
      )
    }

    // A missing transaction is not fatal: the customer simply hasn't paid yet.
    const transaction = await this.fetchTransactionStatus(orderId, true)

    return {
      status: this.mapTransactionStatus(transaction),
      data: transaction ? { ...input.data, ...transaction } : input.data,
    }
  }

  // ---------------------------------------------------------------------------
  // Webhook
  // ---------------------------------------------------------------------------

  /**
   * Handles Midtrans notifications. Medusa exposes these at
   * `POST /hooks/payment/pp_midtrans_midtrans` — configure that URL as the
   * "Payment Notification URL" in your Midtrans dashboard.
   */
  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const data = (payload?.data ?? {}) as MidtransNotificationPayload

    const orderId = data.order_id
    const statusCode = data.status_code
    const grossAmount = data.gross_amount
    const signatureKey = data.signature_key

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    const serverKey = this.serverKey

    if (!serverKey) {
      this.logger_.warn(
        "[midtrans] Ignoring webhook: MIDTRANS_SERVER_KEY is not configured."
      )
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    // Midtrans signs notifications as sha512(order_id + status_code + gross_amount + serverKey).
    const expectedSignature = createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex")

    if (!this.signaturesMatch(expectedSignature, signatureKey)) {
      this.logger_.warn(
        `[midtrans] Ignoring webhook for order ${orderId}: invalid signature.`
      )
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    const withAmount = (action: PaymentActions): WebhookActionResult => ({
      action,
      data: {
        session_id: orderId,
        amount: new BigNumber(Number(grossAmount)),
      },
    })

    const transactionStatus = String(data.transaction_status ?? "").toLowerCase()
    const fraudStatus = String(data.fraud_status ?? "").toLowerCase()

    switch (transactionStatus) {
      case "capture":
        // Card payments are only final once fraud review passes.
        if (fraudStatus === "deny" || fraudStatus === "failure") {
          return withAmount(PaymentActions.FAILED)
        }
        return withAmount(
          fraudStatus === "challenge"
            ? PaymentActions.PENDING
            : PaymentActions.SUCCESSFUL
        )
      case "settlement":
        return withAmount(PaymentActions.SUCCESSFUL)
      case "pending":
      case "authorize":
        return withAmount(PaymentActions.PENDING)
      case "deny":
      case "failure":
        return withAmount(PaymentActions.FAILED)
      case "cancel":
      case "expire":
        return withAmount(PaymentActions.CANCELED)
      default:
        // refund / partial_refund / chargeback don't map to a Medusa cart/order action.
        return { action: PaymentActions.NOT_SUPPORTED }
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private get isSandbox(): boolean {
    // Prefer the live env var so a `.env` change takes effect without restarting
    // Medusa; fall back to the snapshot resolved by `medusa-config.ts`.
    const fromEnv = readEnv("MIDTRANS_SANDBOX")
    if (fromEnv !== undefined) {
      return fromEnv.toLowerCase() !== "false"
    }
    if (typeof this.options_?.sandbox === "boolean") {
      return this.options_.sandbox
    }
    return readBoolEnv("MIDTRANS_SANDBOX", true)
  }

  private get requestTimeoutMs(): number {
    const fromEnv = Number(readEnv("MIDTRANS_REQUEST_TIMEOUT_MS"))
    if (Number.isFinite(fromEnv) && fromEnv > 0) {
      return fromEnv
    }

    if (typeof this.options_?.requestTimeoutMs === "number") {
      return this.options_.requestTimeoutMs
    }

    return DEFAULT_TIMEOUT_MS
  }

  private get snapUrl(): string {
    const base = this.isSandbox ? SNAP_BASE_URL.sandbox : SNAP_BASE_URL.production
    return `${base}/snap/v1/transactions`
  }

  private get coreApiUrl(): string {
    return this.isSandbox
      ? CORE_API_BASE_URL.sandbox
      : CORE_API_BASE_URL.production
  }

  private buildSnapPayload(
    orderId: string,
    grossAmount: number,
    context?: MidtransPaymentContext,
    data?: Record<string, unknown>
  ): MidtransSnapTransactionPayload {
    const payload: MidtransSnapTransactionPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount,
      },
      credit_card: { secure: true },
    }

    const customer = context?.customer
    if (customer) {
      const billing = customer.billing_address ?? undefined

      payload.customer_details = {
        first_name: customer.first_name ?? undefined,
        last_name: customer.last_name ?? undefined,
        email: customer.email ?? undefined,
        phone: customer.phone ?? undefined,
        billing_address: billing
          ? {
              first_name: customer.first_name ?? undefined,
              last_name: customer.last_name ?? undefined,
              email: customer.email ?? undefined,
              phone: customer.phone ?? undefined,
              address: billing.address_1 ?? undefined,
              city: billing.city ?? undefined,
              postal_code: billing.postal_code ?? undefined,
              country_code: billing.country_code ?? undefined,
            }
          : undefined,
      }
    }

    // Always send an explicit allow-list so the Snap popup never shows the
    // "No payment channels available" error, even when the Midtrans dashboard
    // toggles are inconsistent. The storefront can still override the list by
    // passing `enabled_payments` through `payment_session.data`.
    payload.enabled_payments = this.resolveEnabledPayments(data)

    if (data?.expiry && typeof data.expiry === "object") {
      payload.expiry =
        data.expiry as MidtransSnapTransactionPayload["expiry"]
    }
    if (data?.callbacks && typeof data.callbacks === "object") {
      payload.callbacks =
        data.callbacks as MidtransSnapTransactionPayload["callbacks"]
    }

    return payload
  }

  /**
   * Resolves the allow-list of Snap payment channels. A non-empty list from the
   * storefront wins; otherwise the built-in Indonesian default is used so the
   * popup always has channels to render.
   */
  private resolveEnabledPayments(
    data?: Record<string, unknown>
  ): string[] {
    const provided = data?.enabled_payments

    if (Array.isArray(provided)) {
      const sanitized = provided.filter(
        (payment): payment is string =>
          typeof payment === "string" && payment.trim().length > 0
      )

      if (sanitized.length > 0) {
        return sanitized
      }
    }

    return [...DEFAULT_ENABLED_PAYMENTS]
  }

  /**
   * Snapshot of the environment the current Snap token belongs to. Always
   * derived from the live runtime configuration so a session that is persisted
   * and read back later never advertises a stale environment.
   */
  private environmentSnapshot(
    currencyCode?: string
  ): Record<string, unknown> {
    return {
      currency_code: currencyCode?.toLowerCase(),
      client_key: this.clientKey || undefined,
      sandbox: this.isSandbox,
      environment: this.isSandbox ? "sandbox" : "production",
    }
  }

  /**
   * Returns whether a stored payment session still belongs to the Midtrans
   * environment that is currently active. Sessions created before an
   * environment switch (sandbox <-> production) or legacy sessions without a
   * marker report `false`, forcing a fresh token instead of reusing a stale one.
   */
  private sessionMatchesCurrentEnvironment(
    data?: Record<string, unknown>
  ): boolean {
    const storedSandbox = data?.sandbox

    if (typeof storedSandbox === "boolean") {
      return storedSandbox === this.isSandbox
    }

    const storedEnvironment = this.readString(data?.environment)

    if (storedEnvironment) {
      const normalized = storedEnvironment.toLowerCase()

      if (normalized === "production") {
        return !this.isSandbox
      }

      if (normalized === "sandbox") {
        return this.isSandbox
      }
    }

    return false
  }

  private createSnapTransaction(
    payload: MidtransSnapTransactionPayload
  ): Promise<MidtransSnapTransactionResponse> {
    return this.request<MidtransSnapTransactionResponse>(this.snapUrl, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  private async fetchTransactionStatus(
    orderId: string,
    allowNotFound = false
  ): Promise<MidtransTransactionStatus | null> {
    try {
      return await this.request<MidtransTransactionStatus>(
        `${this.coreApiUrl}/v2/${orderId}/status`,
        { method: "GET" }
      )
    } catch (error) {
      if (
        allowNotFound &&
        error instanceof MidtransHttpError &&
        error.statusCode === 404
      ) {
        return null
      }
      throw error
    }
  }

  private async expireTransaction(orderId: string): Promise<void> {
    try {
      await this.request(`${this.coreApiUrl}/v2/${orderId}/expire`, {
        method: "POST",
        body: JSON.stringify({}),
      })
    } catch (error) {
      this.logger_.warn(
        `[midtrans] Could not expire order ${orderId} before updating the amount: ${
          (error as Error)?.message
        }`
      )
    }
  }

  private async request<T>(
    url: string,
    init: { method: string; body?: string }
  ): Promise<T> {
    const serverKey = this.serverKey

    if (!serverKey) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `[midtrans] MIDTRANS_SERVER_KEY is missing or empty. ${describeMidtransEnv(
          this.options_
        )} Set MIDTRANS_SERVER_KEY in apps/backend/.env and restart Medusa.`
      )
    }

    const controller = new AbortController()
    const timeout = setTimeout(
      () => controller.abort(),
      this.requestTimeoutMs
    )

    try {
      const response = await fetch(url, {
        method: init.method,
        body: init.body,
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          // Midtrans uses HTTP Basic auth with the server key as the username.
          Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
        },
      })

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
        const errorMessages = Array.isArray(parsed?.error_messages)
          ? parsed.error_messages.join(", ")
          : parsed?.error_messages
        const message =
          parsed?.status_message ??
          errorMessages ??
          text ??
          `HTTP ${response.status}`

        throw new MidtransHttpError(
          response.status,
          `Midtrans request failed (${response.status}): ${message}`
        )
      }

      return parsed as T
    } catch (error) {
      if (error instanceof MedusaError) {
        throw error
      }

      if ((error as Error)?.name === "AbortError") {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Midtrans request to ${url} timed out.`
        )
      }

      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Midtrans request to ${url} failed: ${(error as Error)?.message}`
      )
    } finally {
      clearTimeout(timeout)
    }
  }

  /**
   * Resolves the Midtrans `order_id` stored on a payment session.
   */
  private resolveOrderId(data?: Record<string, unknown>): string | null {
    return this.readString(data?.order_id) ?? this.readString(data?.session_id)
  }

  private readString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0
      ? value.trim()
      : null
  }

  /**
   * Converts a Medusa amount (major unit) into the integer Midtrans expects.
   * Midtrans only processes IDR, which has no minor unit.
   */
  private toMidtransAmount(
    amount: BigNumberInput,
    currencyCode?: string
  ): number {
    const code = currencyCode?.toLowerCase()

    if (code && code !== "idr") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `[midtrans] Unsupported currency "${currencyCode}". Midtrans only supports IDR.`
      )
    }

    const numeric = new BigNumber(amount).numeric
    const grossAmount = Math.round(numeric)

    if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `[midtrans] Invalid payment amount "${amount}". The gross amount must be a positive integer.`
      )
    }

    return grossAmount
  }

  private toNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === "") {
      return null
    }

    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }

  private isPaidTransaction(status?: string): boolean {
    return PAID_TRANSACTION_STATUSES.includes(
      String(status ?? "").toLowerCase()
    )
  }

  private mapTransactionStatus(
    transaction: MidtransTransactionStatus | null
  ): PaymentSessionStatus {
    if (!transaction) {
      return PaymentSessionStatus.PENDING_AUTHORIZATION
    }

    const status = String(transaction.transaction_status ?? "").toLowerCase()
    const fraud = String(transaction.fraud_status ?? "").toLowerCase()

    switch (status) {
      case "capture":
        if (fraud === "deny" || fraud === "failure") {
          return PaymentSessionStatus.ERROR
        }
        return fraud === "challenge"
          ? PaymentSessionStatus.PENDING_AUTHORIZATION
          : PaymentSessionStatus.CAPTURED
      case "settlement":
        return PaymentSessionStatus.CAPTURED
      case "pending":
      case "authorize":
        return PaymentSessionStatus.PENDING_AUTHORIZATION
      case "deny":
      case "failure":
        return PaymentSessionStatus.ERROR
      case "cancel":
      case "expire":
        return PaymentSessionStatus.CANCELED
      case "refund":
      case "partial_refund":
      case "chargeback":
      case "partial_chargeback":
        // Funds were captured; refunds are tracked through Medusa refunds.
        return PaymentSessionStatus.CAPTURED
      default:
        return PaymentSessionStatus.PENDING
    }
  }

  private signaturesMatch(expected: string, received: string): boolean {
    const expectedBuffer = Buffer.from(expected, "utf8")
    const receivedBuffer = Buffer.from(received, "utf8")

    if (expectedBuffer.length !== receivedBuffer.length) {
      return false
    }

    return timingSafeEqual(expectedBuffer, receivedBuffer)
  }

  private buildError(message: string): MedusaError {
    return new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `[midtrans] ${message}`
    )
  }
}

export default MidtransPaymentProviderService
