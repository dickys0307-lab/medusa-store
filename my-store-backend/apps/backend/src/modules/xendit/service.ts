import { timingSafeEqual } from "crypto"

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
  describeXenditEnv,
  ensureXenditEnv,
  isXenditSecretKeyConfigured,
  normalizeEnvValue,
  readEnv,
} from "./env"
import type {
  XenditCreateInvoicePayload,
  XenditCustomer,
  XenditInvoice,
  XenditInvoiceCallback,
  XenditOptions,
  XenditRefund,
} from "./types"

type InjectedDependencies = {
  logger?: Logger
}

type XenditPaymentContext = InitiatePaymentInput["context"]

// Provider options are a snapshot taken by medusa-config.ts. Reading env values
// lazily keeps key rotation and webhook-token changes working without a rebuild.
ensureXenditEnv()

const XENDIT_API_BASE_URL = "https://api.xendit.co"
const DEFAULT_TIMEOUT_MS = 15_000
const DEFAULT_CURRENCY = "IDR"
const DEFAULT_STORE_URL = "http://localhost:8000"
const WEBHOOK_DEDUPE_TTL_MS = 10 * 60 * 1000

const processedWebhooks = new Map<string, number>()

/**
 * Custom Xendit Invoice provider for Medusa v2.
 *
 * Flow:
 * 1. `initiatePayment` creates an invoice and stores `invoice_url` on the
 *    payment session, so the storefront can redirect the customer to the
 *    secure Xendit checkout page after the order is placed.
 * 2. `authorizePayment` returns PENDING_AUTHORIZATION while the invoice is
 *    unpaid. `completeCartWorkflow` can therefore create the order first.
 * 3. Xendit calls `{BACKEND_URL}/hooks/payment/pp_xendit_xendit`. The callback
 *    is verified with `XENDIT_WEBHOOK_TOKEN`, then Medusa authorizes/captures
 *    the existing payment session for that order.
 */
class XenditPaymentProviderService extends AbstractPaymentProvider<XenditOptions> {
  static identifier = "xendit"

  protected readonly options_: XenditOptions
  protected readonly logger_: Logger

  static validateOptions(options: XenditOptions): void {
    ensureXenditEnv()

    const summary = describeXenditEnv(options)

    if (!isXenditSecretKeyConfigured(options)) {
      console.warn(
        `[xendit] XENDIT_SECRET_KEY is missing or empty. ${summary} ` +
          "Add XENDIT_SECRET_KEY to apps/backend/.env and restart Medusa."
      )
      return
    }

    console.info(`[xendit] configuration ready. ${summary}`)
  }

  constructor(container: InjectedDependencies, options: XenditOptions) {
    super(container, options)

    this.options_ = options ?? ({} as XenditOptions)
    this.logger_ = container?.logger ?? (console as unknown as Logger)
  }

  // ---------------------------------------------------------------------------
  // Session lifecycle
  // ---------------------------------------------------------------------------

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    const { amount, currency_code, data, context } = input
    const sessionId =
      this.readString(data?.session_id) ?? `xendit-${Date.now()}`
    const currency = this.resolveCurrency(currency_code)
    const amountNumber = this.toXenditAmount(amount, currency)

    const existingInvoiceId = this.readString(data?.invoice_id)
    const existingAmount = this.toNumber(data?.amount)

    if (
      existingInvoiceId &&
      this.readString(data?.invoice_url) &&
      existingAmount === amountNumber
    ) {
      const existing = await this.fetchInvoice(existingInvoiceId, true)

      if (existing && !this.isUnusableInvoice(existing)) {
        return {
          id: existing.id,
          status: this.mapInvoiceStatus(existing),
          data: this.buildSessionData(
            existing,
            sessionId,
            amountNumber,
            currency,
            data
          ),
        }
      }
    }

    const invoice = await this.createInvoice(
      sessionId,
      amountNumber,
      currency,
      context,
      data
    )

    return {
      id: invoice.id,
      status: PaymentSessionStatus.PENDING,
      data: this.buildSessionData(
        invoice,
        sessionId,
        amountNumber,
        currency,
        data
      ),
    }
  }

  async updatePayment(
    input: UpdatePaymentInput
  ): Promise<UpdatePaymentOutput> {
    const { amount, currency_code, data, context } = input
    const sessionId =
      this.readString(data?.session_id) ?? `xendit-${Date.now()}`
    const currency = this.resolveCurrency(currency_code)
    const amountNumber = this.toXenditAmount(amount, currency)
    const invoiceId = this.readString(data?.invoice_id)

    if (invoiceId && this.toNumber(data?.amount) === amountNumber) {
      const existing = await this.fetchInvoice(invoiceId, true)

      if (existing && !this.isUnusableInvoice(existing)) {
        return {
          status: this.mapInvoiceStatus(existing),
          data: this.buildSessionData(
            existing,
            sessionId,
            amountNumber,
            currency,
            data
          ),
        }
      }
    }

    if (invoiceId) {
      await this.expireInvoice(invoiceId)
    }

    const invoice = await this.createInvoice(
      sessionId,
      amountNumber,
      currency,
      context,
      data
    )

    return {
      status: PaymentSessionStatus.PENDING,
      data: this.buildSessionData(
        invoice,
        sessionId,
        amountNumber,
        currency,
        data
      ),
    }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return this.cancelPayment(input)
  }

  // ---------------------------------------------------------------------------
  // Authorization / capture / cancel / refund
  // ---------------------------------------------------------------------------

  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    try {
      const status = await this.getPaymentStatus(input)
      return { status: status.status, data: status.data }
    } catch (error) {
      // Keep the checkout usable if Xendit is briefly unreachable. The webhook
      // will finalize the payment once the invoice is actually paid.
      this.logger_.warn(
        `[xendit] Could not read the invoice status while authorizing: ${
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
    // Xendit Invoice payments are auto-captured. There is no second API call to
    // make here; returning stable data keeps admin capture idempotent.
    return {
      data: {
        ...input.data,
        captured: true,
      },
    }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const invoiceId = this.resolveInvoiceId(input.data)

    if (!invoiceId) {
      return { data: input.data }
    }

    try {
      await this.expireInvoice(invoiceId)
      return { data: { ...input.data, status: "EXPIRED" } }
    } catch (error) {
      this.logger_.warn(
        `[xendit] Could not expire invoice ${invoiceId}: ${
          (error as Error)?.message
        }`
      )
      return { data: input.data }
    }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const invoiceId = this.resolveInvoiceId(input.data)

    if (!invoiceId) {
      throw this.buildError(
        "Cannot refund the Xendit payment: the invoice id is missing."
      )
    }

    const currency = this.resolveCurrency(
      this.readString(input.data?.currency_code) ?? undefined
    )

    try {
      const idempotencyKey =
        this.readString(input.context?.idempotency_key) ??
        `${invoiceId}-${Date.now()}`

      const refund = await this.request<XenditRefund>("./refunds", {
        method: "POST",
        headers: { "idempotency-key": idempotencyKey },
        body: JSON.stringify({
          invoice_id: invoiceId,
          amount: this.toXenditAmount(input.amount, currency),
          currency,
          reason: "CANCELLATION",
          reference_id: idempotencyKey,
        }),
      })

      return {
        data: {
          ...input.data,
          refund_id: refund.id,
          refund_status: refund.status,
        },
      }
    } catch (error) {
      throw this.buildError(
        `Failed to refund Xendit invoice ${invoiceId}: ${
          (error as Error)?.message
        }`
      )
    }
  }

  // ---------------------------------------------------------------------------
  // Status
  // ---------------------------------------------------------------------------

  async retrievePayment(
    input: RetrievePaymentInput
  ): Promise<RetrievePaymentOutput> {
    const invoiceId = this.resolveInvoiceId(input.data)

    if (!invoiceId) {
      throw this.buildError(
        "Cannot retrieve the Xendit invoice: the invoice id is missing."
      )
    }

    const invoice = await this.fetchInvoice(invoiceId)

    if (!invoice) {
      throw this.buildError(
        `Xendit invoice ${invoiceId} could not be found.`
      )
    }

    return {
      data: this.buildSessionData(
        invoice,
        this.readString(input.data?.session_id) ?? invoice.external_id,
        this.toNumber(invoice.amount) ?? this.toNumber(input.data?.amount) ?? 0,
        this.resolveCurrency(invoice.currency ?? this.readString(input.data?.currency_code) ?? undefined),
        input.data
      ),
    }
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    const invoiceId = this.resolveInvoiceId(input.data)

    if (!invoiceId) {
      return {
        status: PaymentSessionStatus.PENDING_AUTHORIZATION,
        data: input.data,
      }
    }

    const invoice = await this.fetchInvoice(invoiceId, true)

    if (!invoice) {
      return {
        status: PaymentSessionStatus.PENDING_AUTHORIZATION,
        data: input.data,
      }
    }

    return {
      status: this.mapInvoiceStatus(invoice),
      data: this.buildSessionData(
        invoice,
        this.readString(input.data?.session_id) ?? invoice.external_id,
        this.toNumber(invoice.amount) ?? this.toNumber(input.data?.amount) ?? 0,
        this.resolveCurrency(invoice.currency ?? this.readString(input.data?.currency_code) ?? undefined),
        input.data
      ),
    }
  }

  // ---------------------------------------------------------------------------
  // Webhook
  // ---------------------------------------------------------------------------

  /**
   * Handles Xendit Invoice callbacks. Configure the Xendit dashboard callback
   * URL as `{BACKEND_URL}/hooks/payment/pp_xendit_xendit`.
   */
  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const data = (payload?.data ?? {}) as XenditInvoiceCallback
    const callbackToken = this.readCallbackToken(payload?.headers)

    if (!callbackToken || !this.tokensMatch(this.webhookToken, callbackToken)) {
      this.logger_.warn(
        "[xendit] Ignoring webhook with a missing or invalid callback token."
      )
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    const invoiceId = this.readString(data.id)
    const sessionId = this.readString(data.external_id)
    const status = String(data.status ?? "").toUpperCase()

    if (!invoiceId || !sessionId || !status) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    if (this.isFinalStatus(status)) {
      const key = `${invoiceId}:${status}:${sessionId}`
      const now = Date.now()

      for (const [seenKey, seenAt] of processedWebhooks) {
        if (now - seenAt > WEBHOOK_DEDUPE_TTL_MS) {
          processedWebhooks.delete(seenKey)
        }
      }

      if (processedWebhooks.has(key)) {
        return { action: PaymentActions.NOT_SUPPORTED }
      }

      processedWebhooks.set(key, now)
    }

    const rawAmount = data.paid_amount ?? data.amount
    const amount = this.toNumber(rawAmount)

    if (amount === null || amount <= 0) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    const withAmount = (action: PaymentActions): WebhookActionResult => ({
      action,
      data: {
        session_id: sessionId,
        amount: new BigNumber(amount),
      },
    })

    switch (status) {
      case "PAID":
        return withAmount(PaymentActions.SUCCESSFUL)
      case "EXPIRED":
      case "CANCELED":
        return withAmount(PaymentActions.CANCELED)
      case "FAILED":
        return withAmount(PaymentActions.FAILED)
      case "PENDING":
        return withAmount(PaymentActions.PENDING)
      default:
        return { action: PaymentActions.NOT_SUPPORTED }
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private get secretKey(): string {
    return (
      readEnv("XENDIT_SECRET_KEY") ??
      normalizeEnvValue(this.options_?.secretKey) ??
      ""
    )
  }

  private get webhookToken(): string {
    return (
      readEnv("XENDIT_WEBHOOK_TOKEN") ??
      normalizeEnvValue(this.options_?.webhookToken) ??
      ""
    )
  }

  private get requestTimeoutMs(): number {
    const fromEnv = Number(readEnv("XENDIT_REQUEST_TIMEOUT_MS"))
    if (Number.isFinite(fromEnv) && fromEnv > 0) {
      return fromEnv
    }

    if (
      typeof this.options_?.requestTimeoutMs === "number" &&
      this.options_.requestTimeoutMs > 0
    ) {
      return this.options_.requestTimeoutMs
    }

    return DEFAULT_TIMEOUT_MS
  }

  private get storeUrl(): string {
    return (
      readEnv("XENDIT_STORE_URL") ??
      normalizeEnvValue(this.options_?.storeUrl) ??
      DEFAULT_STORE_URL
    )
  }

  private resolveCurrency(currencyCode?: string): string {
    const configured =
      currencyCode ??
      readEnv("XENDIT_CURRENCY") ??
      normalizeEnvValue(this.options_?.currency) ??
      DEFAULT_CURRENCY

    return configured.toUpperCase()
  }

  private readRecord(value: unknown): Record<string, unknown> | null {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return null
    }

    return value as Record<string, unknown>
  }

  private nonEmptyString(value: unknown): string | undefined {
    if (typeof value !== "string") {
      return undefined
    }

    const normalized = value.trim()
    return normalized.length > 0 ? normalized : undefined
  }

  private normalizeMobileNumber(value: unknown): string | undefined {
    const raw = this.nonEmptyString(value)

    if (!raw) {
      return undefined
    }

    const compact = raw.replace(/[\s().-]/g, "")

    if (!/^\+?[0-9]+$/.test(compact)) {
      return undefined
    }

    const digits = compact.replace(/\D/g, "")

    if (!digits) {
      return undefined
    }

    let normalized: string

    if (compact.startsWith("+")) {
      normalized = `+${digits}`
    } else if (digits.startsWith("0")) {
      normalized = `+62${digits.slice(1)}`
    } else if (digits.startsWith("62")) {
      normalized = `+${digits}`
    } else if (digits.startsWith("8")) {
      normalized = `+62${digits}`
    } else {
      return undefined
    }

    if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
      return undefined
    }

    if (normalized.startsWith("+62") && !/^\+628[0-9]{8,12}$/.test(normalized)) {
      return undefined
    }

    return normalized
  }

  private buildCustomer(
    context?: XenditPaymentContext,
    data?: Record<string, unknown>
  ): XenditCustomer | undefined {
    const contextCustomer = context?.customer
    const shipping = this.readRecord(data?.shipping_address)
    const billing =
      this.readRecord(data?.billing_address) ??
      this.readRecord(contextCustomer?.billing_address)
    const dataCustomer = this.readRecord(data?.customer)

    const mobileNumber = this.normalizeMobileNumber(
      shipping?.phone ??
        billing?.phone ??
        dataCustomer?.phone ??
        data?.phone ??
        contextCustomer?.phone
    )
    const email =
      this.nonEmptyString(shipping?.email) ??
      this.nonEmptyString(billing?.email) ??
      this.nonEmptyString(dataCustomer?.email) ??
      this.nonEmptyString(data?.email) ??
      this.nonEmptyString(contextCustomer?.email)
    const givenNames =
      this.nonEmptyString(shipping?.first_name) ??
      this.nonEmptyString(billing?.first_name) ??
      this.nonEmptyString(dataCustomer?.first_name) ??
      this.nonEmptyString(contextCustomer?.first_name) ??
      email ??
      "Customer"
    const surname =
      this.nonEmptyString(shipping?.last_name) ??
      this.nonEmptyString(billing?.last_name) ??
      this.nonEmptyString(dataCustomer?.last_name) ??
      this.nonEmptyString(contextCustomer?.last_name)

    const customer: XenditCustomer = {
      given_names: givenNames,
    }

    if (surname) {
      customer.surname = surname
    }

    if (email) {
      customer.email = email
    }

    if (mobileNumber) {
      customer.mobile_number = mobileNumber
    }

    return customer
  }

  private buildInvoicePayload(
    sessionId: string,
    amount: number,
    currency: string,
    context?: XenditPaymentContext,
    data?: Record<string, unknown>
  ): XenditCreateInvoicePayload {
    const payload: XenditCreateInvoicePayload = {
      external_id: sessionId,
      amount,
      currency,
      description: `Medusa payment session ${sessionId}`,
      success_redirect_url: this.buildReturnUrl("success", sessionId),
      failure_redirect_url: this.buildReturnUrl("failed", sessionId),
      metadata: {
        medusa_payment_session_id: sessionId,
      },
    }

    const customer = this.buildCustomer(context, data)

    if (customer?.email) {
      payload.payer_email = customer.email
    }

    if (customer) {
      payload.customer = customer
    }

    return payload
  }

  private buildReturnUrl(status: "success" | "failed", sessionId: string): string {
    const configured =
      status === "success"
        ? readEnv("XENDIT_SUCCESS_URL") ??
          normalizeEnvValue(this.options_?.successUrl)
        : readEnv("XENDIT_FAILURE_URL") ??
          normalizeEnvValue(this.options_?.failureUrl)

    const fallback = `${this.storeUrl.replace(/\/$/, "")}/id/checkout/xendit/return`

    try {
      const url = new URL(configured ?? fallback)
      url.searchParams.set("status", status)
      url.searchParams.set("session_id", sessionId)
      return url.toString()
    } catch {
      return `${fallback}?status=${status}&session_id=${encodeURIComponent(sessionId)}`
    }
  }

  private async createInvoice(
    sessionId: string,
    amount: number,
    currency: string,
    context?: XenditPaymentContext,
    data?: Record<string, unknown>
  ): Promise<XenditInvoice> {
    const payload = this.buildInvoicePayload(
      sessionId,
      amount,
      currency,
      context,
      data
    )

    try {
      return await this.request<XenditInvoice>("./v2/invoices/", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    } catch (error) {
      throw this.buildError(
        `Failed to create the Xendit invoice for session ${sessionId}: ${
          (error as Error)?.message
        }`
      )
    }
  }

  private async fetchInvoice(
    invoiceId: string,
    tolerateMissing = false
  ): Promise<XenditInvoice | null> {
    try {
      return await this.request<XenditInvoice>(
        `./v2/invoices/${encodeURIComponent(invoiceId)}`,
        { method: "GET" }
      )
    } catch (error) {
      if (tolerateMissing) {
        this.logger_.warn(
          `[xendit] Could not read invoice ${invoiceId}: ${
            (error as Error)?.message
          }`
        )
        return null
      }

      throw this.buildError(
        `Failed to retrieve Xendit invoice ${invoiceId}: ${
          (error as Error)?.message
        }`
      )
    }
  }

  private async expireInvoice(invoiceId: string): Promise<void> {
    await this.request(`./invoices/${encodeURIComponent(invoiceId)}/expire!`, {
      method: "POST",
      body: JSON.stringify({}),
    })
  }

  private buildSessionData(
    invoice: XenditInvoice,
    sessionId: string,
    amount: number,
    currency: string,
    previous?: Record<string, unknown>
  ): Record<string, unknown> {
    return {
      ...previous,
      session_id: sessionId,
      external_id: invoice.external_id ?? sessionId,
      invoice_id: invoice.id,
      invoice_url: invoice.invoice_url,
      status: invoice.status,
      amount,
      paid_amount: invoice.paid_amount,
      currency_code: currency,
      xendit_currency: invoice.currency ?? currency,
      environment: "xendit",
    }
  }

  private mapInvoiceStatus(invoice: XenditInvoice | null): PaymentSessionStatus {
    if (!invoice) {
      return PaymentSessionStatus.PENDING_AUTHORIZATION
    }

    switch (String(invoice.status ?? "").toUpperCase()) {
      case "PAID":
        return PaymentSessionStatus.CAPTURED
      case "EXPIRED":
      case "CANCELED":
        return PaymentSessionStatus.CANCELED
      case "FAILED":
        return PaymentSessionStatus.ERROR
      default:
        return PaymentSessionStatus.PENDING_AUTHORIZATION
    }
  }

  private isUnusableInvoice(invoice: XenditInvoice): boolean {
    const status = String(invoice.status ?? "").toUpperCase()
    return status === "EXPIRED" || status === "FAILED" || status === "CANCELED"
  }

  private isFinalStatus(status: string): boolean {
    return ["PAID", "EXPIRED", "FAILED", "CANCELED"].includes(status)
  }

  private resolveInvoiceId(data?: Record<string, unknown>): string | null {
    return this.readString(data?.invoice_id) ?? this.readString(data?.external_id)
  }

  private readString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0
      ? value.trim()
      : null
  }

  private toNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === "") {
      return null
    }

    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }

  private toXenditAmount(amount: BigNumberInput, currencyCode?: string): number {
    const code = currencyCode?.toUpperCase() ?? DEFAULT_CURRENCY

    if (code !== DEFAULT_CURRENCY) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `[xendit] Unsupported currency "${currencyCode}". Xendit Invoice is configured for IDR.`
      )
    }

    const numeric = new BigNumber(amount).numeric
    const value = Math.round(numeric)

    if (!Number.isFinite(value) || value <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `[xendit] Invalid payment amount "${amount}". The invoice amount must be a positive integer.`
      )
    }

    return value
  }

  private readCallbackToken(
    headers: ProviderWebhookPayload["payload"]["headers"] | undefined
  ): string | null {
    if (!headers) {
      return null
    }

    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() !== "x-callback-token") {
        continue
      }

      if (typeof value === "string") {
        return this.readString(value)
      }

      if (Array.isArray(value) && typeof value[0] === "string") {
        return this.readString(value[0])
      }
    }

    return null
  }

  private tokensMatch(expected: string, actual: string): boolean {
    if (!expected || !actual) {
      return false
    }

    const expectedBuffer = Buffer.from(expected)
    const actualBuffer = Buffer.from(actual)

    return (
      expectedBuffer.length === actualBuffer.length &&
      timingSafeEqual(expectedBuffer, actualBuffer)
    )
  }

  private buildError(message: string): MedusaError {
    return new MedusaError(MedusaError.Types.UNEXPECTED_STATE, message)
  }

  private async request<T>(
    path: string,
    init: RequestInit
  ): Promise<T> {
    const secretKey = this.secretKey

    if (!secretKey) {
      throw this.buildError(
        "XENDIT_SECRET_KEY is not configured. Add it to apps/backend/.env and restart Medusa."
      )
    }

    const controller = new AbortController()
    const timeout = setTimeout(
      () => controller.abort(),
      this.requestTimeoutMs
    )

    const url = path.startsWith("http")
      ? path
      : `${XENDIT_API_BASE_URL}/${path.replace(/^\.\//, "")}`

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString(
            "base64"
          )}`,
          "Content-Type": "application/json",
          ...(init.headers ?? {}),
        },
      })

      const text = await response.text()

      if (!response.ok) {
        throw this.buildError(
          `Xendit responded with ${response.status}: ${text.slice(0, 300)}`
        )
      }

      return text ? (JSON.parse(text) as T) : ({} as T)
    } finally {
      clearTimeout(timeout)
    }
  }
}

export default XenditPaymentProviderService
