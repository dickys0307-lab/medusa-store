import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { sendHtmlEmail } from "../../lib/mailer"
import {
  resolveOrderTracking,
  type OrderFulfillmentLike,
} from "../../lib/order-tracking"
import { REFUND_METHOD_LABEL } from "../dispute/helpers"
import {
  type CustomEmailTrigger,
  findActiveCustomTemplate,
  resolveEmailNotificationService,
} from "./custom-types"
import { EMAIL_NOTIFICATION_MODULE } from "./index"
import EmailNotificationModuleService from "./service"
import {
  type DisputeEmailStage,
  type OrderLineItem,
  type RenderedEmail,
  formatAmount,
  renderCustomEmail,
  renderDisputeUpdateEmail,
  renderOrderCanceledEmail,
  renderOrderCompletedEmail,
  renderOrderPlacedEmail,
  renderOrderShippedEmail,
  renderPaymentCapturedEmail,
  renderRefundProcessedEmail,
  renderReturnProcessedEmail,
  renderSampleEmail,
} from "./templates"

/** Metadata keys used as idempotency guards so a retried event never double-sends. */
const ORDER_PLACED_FLAG = "email_order_placed_sent_at"
const PAYMENT_CAPTURED_FLAG = "email_payment_captured_sent_at"
const ORDER_CANCELED_FLAG = "email_order_canceled_sent_at"
const ORDER_COMPLETED_FLAG = "email_order_completed_sent_at"
/**
 * Shipped / return / refund emails may legitimately happen more than once per
 * order (partial shipments, multiple returns, partial refunds), so they are
 * keyed per entity instead of using a single scalar flag.
 */
const ORDER_SHIPPED_FLAG_PREFIX = "email_order_shipped_at:"
const RETURN_PROCESSED_FLAG_PREFIX = "email_return_processed_at:"
const REFUND_PROCESSED_FLAG_PREFIX = "email_refund_processed_at:"
/**
 * Dispute emails are keyed per dispute + stage so a dispute that moves through
 * several states notifies the customer once for each meaningful change.
 */
const DISPUTE_UPDATE_FLAG_PREFIX = "email_dispute_update_at:"

const DEFAULT_STOREFRONT_URL = "http://localhost:8000"

/** Money fields come back as numbers, strings or BigNumber-ish objects depending on the query. */
const toNumber = (value: unknown): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0
  }
  if (typeof value === "string") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  if (value && typeof value === "object") {
    const candidate =
      (value as { numeric?: unknown }).numeric ??
      (value as { raw?: unknown }).raw ??
      (value as { value?: unknown }).value
    return toNumber(candidate)
  }
  return 0
}

const getStorefrontUrl = (): string =>
  (
    process.env.STOREFRONT_URL ??
    process.env.XENDIT_STORE_URL ??
    DEFAULT_STOREFRONT_URL
  )
    .trim()
    .replace(/\/$/, "")

const humanizeProvider = (providerId?: string | null): string | undefined => {
  if (!providerId) {
    return undefined
  }
  const normalized = providerId.toLowerCase()
  if (normalized.includes("midtrans")) return "Midtrans"
  if (normalized.includes("xendit")) return "Xendit"
  if (normalized.includes("manual")) return "Transfer Manual"
  return providerId
}

const fullName = (
  customer?: { first_name?: string | null; last_name?: string | null } | null
): string | undefined => {
  const name = `${customer?.first_name ?? ""} ${customer?.last_name ?? ""}`.trim()
  return name || undefined
}

type NotificationResult = {
  sent: boolean
  skipped?: boolean
  error?: string
}

type NotifyOptions = {
  /** Bypass the idempotency guard (used by the Admin "test" button). */
  force?: boolean
  /** Redirect the email to a specific address instead of the customer's. */
  overrideTo?: string
}

/**
 * Records the outcome of a send attempt. Never throws: logging must not be
 * able to break the notification flow.
 */
const logNotification = async (
  container: MedusaContainer,
  entry: {
    to: string
    type: string
    reference_id?: string | null
    reference_type?: string | null
    subject: string
    status: "sent" | "failed"
    error?: string | null
    message_id?: string | null
    payload?: Record<string, unknown> | null
  }
) => {
  try {
    const service =
      container.resolve<EmailNotificationModuleService>(EMAIL_NOTIFICATION_MODULE)
    await service.createEmailNotificationLogs({
      to: entry.to,
      type: entry.type,
      reference_id: entry.reference_id ?? null,
      reference_type: entry.reference_type ?? null,
      subject: entry.subject,
      status: entry.status,
      error: entry.error ?? null,
      message_id: entry.message_id ?? null,
      payload: entry.payload ?? null,
      sent_at: new Date(),
    })
  } catch (error) {
    console.error(
      `[email-notification] Gagal menyimpan log notifikasi: ${
        (error as Error)?.message
      }`
    )
  }
}

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "currency_code",
  "subtotal",
  "shipping_total",
  "tax_total",
  "total",
  "metadata",
  "items.product_title",
  "items.title",
  "items.variant_title",
  "items.quantity",
  "items.unit_price",
  "items.total",
  "customer.id",
  "customer.email",
  "customer.first_name",
  "customer.last_name",
]

/**
 * Extra relations needed only for the "shipped" email. Requested on top of
 * `ORDER_FIELDS`; `labels` is tried separately because a graph that cannot
 * expand the relation should still return the rest of the order.
 */
const TRACKING_FIELDS = [
  "fulfillments.id",
  "fulfillments.provider_id",
  "fulfillments.data",
  "fulfillments.metadata",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
]

const TRACKING_LABEL_FIELDS = [
  "fulfillments.labels.id",
  "fulfillments.labels.tracking_number",
  "fulfillments.labels.tracking_url",
]

type FetchedOrder = {
  id: string
  display_id?: string | number | null
  email?: string | null
  currency_code?: string | null
  subtotal?: unknown
  shipping_total?: unknown
  tax_total?: unknown
  total?: unknown
  metadata?: Record<string, unknown> | null
  items?: Array<{
    product_title?: string | null
    title?: string | null
    variant_title?: string | null
    quantity?: unknown
    unit_price?: unknown
    total?: unknown
  }> | null
  customer?: {
    id?: string | null
    email?: string | null
    first_name?: string | null
    last_name?: string | null
  } | null
  fulfillments?: OrderFulfillmentLike[] | null
}

const fetchOrder = async (
  container: MedusaContainer,
  orderId: string
): Promise<FetchedOrder | undefined> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })
  return (data?.[0] as FetchedOrder) ?? undefined
}

/**
 * Same as `fetchOrder` but also loads the fulfilments (and their labels) so the
 * "shipped" email can render the courier + tracking number. Degrades to the
 * plain order when the label relation cannot be expanded.
 */
const fetchOrderWithTracking = async (
  container: MedusaContainer,
  orderId: string
): Promise<FetchedOrder | undefined> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const baseFields = [...new Set([...ORDER_FIELDS, ...TRACKING_FIELDS])]

  try {
    const { data } = await query.graph({
      entity: "order",
      fields: [...baseFields, ...TRACKING_LABEL_FIELDS],
      filters: { id: orderId },
    })
    return (data?.[0] as FetchedOrder) ?? undefined
  } catch {
    const { data } = await query.graph({
      entity: "order",
      fields: baseFields,
      filters: { id: orderId },
    })
    return (data?.[0] as FetchedOrder) ?? undefined
  }
}

const toLineItems = (order: FetchedOrder): OrderLineItem[] =>
  (order.items ?? []).map((item) => ({
    title: (item.product_title || item.title || "Produk") as string,
    variant_title: item.variant_title ?? null,
    quantity: toNumber(item.quantity) || 1,
    unit_price: toNumber(item.unit_price),
    total: toNumber(item.total),
  }))

/** Builds the `{{placeholder}}` values available to admin-created templates. */
const buildCustomContext = (
  order: FetchedOrder | undefined,
  storefront: string,
  extras: Record<string, string> = {}
): Record<string, string> => {
  const currency = order?.currency_code ?? "idr"
  const items = order ? toLineItems(order) : []

  return {
    customer_name: fullName(order?.customer) ?? "",
    order_id: order?.id ?? "",
    order_number: order ? `#${order.display_id ?? order.id}` : "",
    order_display_id: order?.display_id != null ? String(order.display_id) : "",
    status: "",
    total: order ? formatAmount(toNumber(order.total), currency) : "",
    subtotal: order ? formatAmount(toNumber(order.subtotal), currency) : "",
    currency: currency.toUpperCase(),
    items: items
      .map(
        (item) =>
          `- ${item.title}${item.variant_title ? ` (${item.variant_title})` : ""} x${item.quantity}`
      )
      .join("\n"),
    tracking_number: "",
    courier: "",
    courier_name: "",
    refund_amount: "",
    bank_name: "",
    account_number: "",
    account_holder: "",
    rejection_reason: "",
    storefront_url: storefront,
    date: new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    ...extras,
  }
}

/**
 * Overrides a built-in template with an active admin-created one when a type is
 * bound to this trigger. Falls back to the built-in render on any lookup error
 * so custom templates can never break a notification.
 */
const applyCustomTemplate = async (
  container: MedusaContainer,
  trigger: CustomEmailTrigger,
  context: Record<string, string>,
  fallback: RenderedEmail
): Promise<RenderedEmail> => {
  try {
    const custom = await findActiveCustomTemplate(container, trigger)
    if (!custom) {
      return fallback
    }

    return renderCustomEmail(
      { name: custom.name, subject: custom.subject, body: custom.body },
      context
    )
  } catch {
    return fallback
  }
}

/**
 * Maps a dispute lifecycle stage to the admin-managed trigger that can override
 * its built-in template. Several internal stages share a public trigger (e.g.
 * "item_returning" is part of the approved flow).
 */
const DISPUTE_STAGE_TRIGGER: Record<string, CustomEmailTrigger> = {
  submitted: "dispute_submitted",
  under_review: "dispute_under_review",
  approved: "dispute_approved",
  item_returning: "dispute_approved",
  rejected: "dispute_rejected",
  received: "dispute_received",
  refund_recorded: "refund_processed",
  resolved: "dispute_approved",
}

const disputeStageTrigger = (stage: string): CustomEmailTrigger =>
  DISPUTE_STAGE_TRIGGER[stage] ?? "dispute_submitted"

/** Best-effort lookup of the payment provider used on an order (never throws). */
const resolveOrderPaymentProvider = async (
  container: MedusaContainer,
  orderId: string
): Promise<string | undefined> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  try {
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "payment_collections.payment_sessions.provider_id"],
      filters: { id: orderId },
    })
    const collections =
      (data?.[0] as { payment_collections?: Array<{
        payment_sessions?: Array<{ provider_id?: string | null }> | null
      }> })?.payment_collections ?? []

    for (const collection of collections) {
      for (const session of collection.payment_sessions ?? []) {
        if (session?.provider_id) {
          return humanizeProvider(session.provider_id)
        }
      }
    }
  } catch {
    // The relation may not be loadable in every setup - fall back silently.
  }
  return undefined
}

const markOrderFlag = async (
  container: MedusaContainer,
  orderId: string,
  metadata: Record<string, unknown> | null | undefined,
  flag: string,
  logger?: { warn: (message: string) => void }
) => {
  try {
    const orderService = container.resolve(Modules.ORDER)
    await orderService.updateOrders([
      {
        id: orderId,
        metadata: { ...(metadata ?? {}), [flag]: new Date().toISOString() },
      },
    ])
  } catch (error) {
    logger?.warn(
      `[email-notification] Gagal menyimpan flag ${flag} untuk order ${orderId}: ${
        (error as Error)?.message
      }`
    )
  }
}

/* -------------------------------------------------------------------------- */
/* Order placed                                                                */
/* -------------------------------------------------------------------------- */

export const notifyOrderPlaced = async (
  container: MedusaContainer,
  orderId: string,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(`[email-notification] Order ${orderId} tidak ditemukan.`)
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    if (!options.force && metadata[ORDER_PLACED_FLAG]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const paymentMethod = await resolveOrderPaymentProvider(container, orderId)
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      "order_placed",
      buildCustomContext(order, storefront, { status: "Menunggu Pembayaran" }),
      renderOrderPlacedEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        items: toLineItems(order),
        subtotal: toNumber(order.subtotal),
        shipping_total: toNumber(order.shipping_total),
        tax_total: toNumber(order.tax_total),
        total: toNumber(order.total),
        currency_code: order.currency_code,
        payment_method: paymentMethod,
        orders_url: `${storefront}/id/account/orders`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, ORDER_PLACED_FLAG, logger)
    }

    await logNotification(container, {
      to,
      type: "order_placed",
      reference_id: orderId,
      reference_type: "order",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: { order_id: orderId, total: toNumber(order.total), currency: order.currency_code },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email order placed ${orderId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Payment captured                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Resolves the order that owns a payment by walking the
 * `order_payment_collection` link (the same path `capturePaymentWorkflow` uses).
 */
const resolveOrderIdFromPayment = async (
  container: MedusaContainer,
  paymentId: string
): Promise<string | undefined> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: payments } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection_id"],
    filters: { id: paymentId },
  })

  const paymentCollectionId = (payments?.[0] as { payment_collection_id?: string })
    ?.payment_collection_id

  if (!paymentCollectionId) {
    return undefined
  }

  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: ["order.id"],
    filters: { payment_collection_id: paymentCollectionId },
  })

  const first = links?.[0] as
    | { order?: { id?: string | null } | null; order_id?: string | null }
    | undefined

  return first?.order?.id ?? first?.order_id ?? undefined
}

export const notifyPaymentCaptured = async (
  container: MedusaContainer,
  paymentId: string,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const orderId = await resolveOrderIdFromPayment(container, paymentId)

    if (!orderId) {
      logger.warn(
        `[email-notification] Tidak dapat menemukan order untuk payment ${paymentId}.`
      )
      return { sent: false, error: "Order untuk payment tidak ditemukan." }
    }

    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(
        `[email-notification] Order ${orderId} (payment ${paymentId}) tidak ditemukan.`
      )
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    if (!options.force && metadata[PAYMENT_CAPTURED_FLAG]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email pembayaran dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const paymentMethod = await resolveOrderPaymentProvider(container, orderId)
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      "payment_captured",
      buildCustomContext(order, storefront, { status: "Lunas" }),
      renderPaymentCapturedEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        items: toLineItems(order),
        total_paid: toNumber(order.total),
        currency_code: order.currency_code,
        payment_method: paymentMethod,
        orders_url: `${storefront}/id/account/orders`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, PAYMENT_CAPTURED_FLAG, logger)
    }

    await logNotification(container, {
      to,
      type: "payment_captured",
      reference_id: orderId,
      reference_type: "order",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: {
        order_id: orderId,
        payment_id: paymentId,
        total_paid: toNumber(order.total),
        currency: order.currency_code,
      },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email payment captured ${paymentId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Order shipped                                                               */
/* -------------------------------------------------------------------------- */

export type OrderShippedInput = {
  order_id: string
  fulfillment_id?: string | null
  /** Medusa's opt-out flag coming from `order.fulfillment_created`. */
  no_notification?: boolean
}

export const notifyOrderShipped = async (
  container: MedusaContainer,
  input: OrderShippedInput,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = input.order_id
  const fulfillmentId = input.fulfillment_id ?? null

  try {
    // Respect the admin's "do not notify" choice unless it is a manual test.
    if (input.no_notification && !options.force) {
      return { sent: false, skipped: true }
    }

    const order = await fetchOrderWithTracking(container, orderId)

    if (!order) {
      logger.warn(`[email-notification] Order ${orderId} tidak ditemukan (shipped).`)
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    const flag = `${ORDER_SHIPPED_FLAG_PREFIX}${fulfillmentId ?? "any"}`
    if (!options.force && metadata[flag]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email pengiriman dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const tracking = resolveOrderTracking({
      metadata: order.metadata,
      fulfillments: order.fulfillments,
    })
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      "order_shipped",
      buildCustomContext(order, storefront, {
        status: "Dikirim",
        tracking_number: tracking.trackingNumber ?? "",
        courier_name: [tracking.courierName, tracking.service].filter(Boolean).join(" - "),
      }),
      renderOrderShippedEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        items: toLineItems(order),
        courier_name: tracking.courierName,
        service: tracking.service,
        tracking_number: tracking.trackingNumber,
        tracking_url: tracking.trackingUrl,
        shipped_at: tracking.shippedAt ?? new Date().toISOString(),
        currency_code: order.currency_code,
        orders_url: `${storefront}/id/account/orders/details/${order.id}`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, flag, logger)
    }

    await logNotification(container, {
      to,
      type: "order_shipped",
      reference_id: orderId,
      reference_type: "order",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: {
        order_id: orderId,
        fulfillment_id: fulfillmentId,
        tracking_number: tracking.trackingNumber || null,
        courier_code: tracking.courierCode || null,
      },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email pengiriman ${orderId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Order canceled                                                              */
/* -------------------------------------------------------------------------- */

/** Reads a human-readable cancel reason from the order metadata (best-effort). */
const readCancelReason = (metadata: Record<string, unknown>): string => {
  for (const key of ["cancel_reason", "canceled_reason", "cancellation_reason"]) {
    const value = metadata[key]
    if (typeof value === "string" && value.trim()) {
      return value.trim()
    }
  }
  return ""
}

export const notifyOrderCanceled = async (
  container: MedusaContainer,
  orderId: string,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(`[email-notification] Order ${orderId} tidak ditemukan (canceled).`)
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    if (!options.force && metadata[ORDER_CANCELED_FLAG]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email pembatalan dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const reason = readCancelReason(metadata)
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      "order_canceled",
      buildCustomContext(order, storefront, {
        status: "Dibatalkan",
        rejection_reason: reason,
      }),
      renderOrderCanceledEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        items: toLineItems(order),
        total: toNumber(order.total),
        reason: reason || null,
        currency_code: order.currency_code,
        orders_url: `${storefront}/id/account/orders/details/${order.id}`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, ORDER_CANCELED_FLAG, logger)
    }

    await logNotification(container, {
      to,
      type: "order_canceled",
      reference_id: orderId,
      reference_type: "order",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: { order_id: orderId, reason: reason || null },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email pembatalan ${orderId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Order completed                                                             */
/* -------------------------------------------------------------------------- */

export const notifyOrderCompleted = async (
  container: MedusaContainer,
  orderId: string,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(`[email-notification] Order ${orderId} tidak ditemukan (completed).`)
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    if (!options.force && metadata[ORDER_COMPLETED_FLAG]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email selesai dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      "order_completed",
      buildCustomContext(order, storefront, { status: "Selesai" }),
      renderOrderCompletedEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        items: toLineItems(order),
        total: toNumber(order.total),
        currency_code: order.currency_code,
        review_url: `${storefront}/id/account/orders/details/${order.id}`,
        orders_url: `${storefront}/id/account/orders/details/${order.id}`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, ORDER_COMPLETED_FLAG, logger)
    }

    await logNotification(container, {
      to,
      type: "order_completed",
      reference_id: orderId,
      reference_type: "order",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: { order_id: orderId, total: toNumber(order.total) },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email selesai ${orderId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Return processed                                                            */
/* -------------------------------------------------------------------------- */

type FetchedReturn = {
  id?: string
  display_id?: string | number | null
  status?: string | null
  refund_amount?: unknown
  items?: Array<{
    quantity?: unknown
    item?: {
      product_title?: string | null
      title?: string | null
      variant_title?: string | null
      unit_price?: unknown
      total?: unknown
    } | null
  }> | null
}

const RETURN_FIELDS = [
  "id",
  "display_id",
  "status",
  "refund_amount",
  "requested_at",
  "received_at",
  "items.quantity",
  "items.item.product_title",
  "items.item.title",
  "items.item.variant_title",
  "items.item.unit_price",
  "items.item.total",
]

/** Best-effort fetch of a return (the entity name is only available on some setups). */
const fetchReturnDetails = async (
  container: MedusaContainer,
  returnId: string
): Promise<FetchedReturn | undefined> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  try {
    const { data } = await query.graph({
      entity: "order_return",
      fields: RETURN_FIELDS,
      filters: { id: returnId },
    })
    return (data?.[0] as FetchedReturn) ?? undefined
  } catch {
    return undefined
  }
}

const returnItemsToLineItems = (ret?: FetchedReturn): OrderLineItem[] =>
  (ret?.items ?? []).map((item) => {
    const source = item.item ?? undefined
    return {
      title: (source?.product_title || source?.title || "Produk") as string,
      variant_title: source?.variant_title ?? null,
      quantity: toNumber(item.quantity) || 1,
      unit_price: toNumber(source?.unit_price),
      total: toNumber(source?.total),
    }
  })

export type ReturnProcessedInput = {
  order_id: string
  return_id?: string | null
  /** Which event triggered the email; drives the copy when the status is unknown. */
  stage?: "requested" | "received"
}

export const notifyReturnProcessed = async (
  container: MedusaContainer,
  input: ReturnProcessedInput,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = input.order_id
  const returnId = input.return_id ?? null

  try {
    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(`[email-notification] Order ${orderId} tidak ditemukan (return).`)
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    const flag = `${RETURN_PROCESSED_FLAG_PREFIX}${returnId ?? "any"}:${input.stage ?? "status"}`
    if (!options.force && metadata[flag]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email retur dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const returnData = returnId ? await fetchReturnDetails(container, returnId) : undefined
    const refundAmount = toNumber(returnData?.refund_amount)
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      input.stage === "received" ? "return_received" : "return_requested",
      buildCustomContext(order, storefront, {
        status: returnData?.status ?? input.stage ?? "",
        refund_amount:
          refundAmount > 0 ? formatAmount(refundAmount, order.currency_code) : "",
      }),
      renderReturnProcessedEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        status: returnData?.status ?? null,
        stage: input.stage,
        items: returnItemsToLineItems(returnData),
        refund_amount: refundAmount > 0 ? refundAmount : null,
        currency_code: order.currency_code,
        orders_url: `${storefront}/id/account/orders/details/${order.id}`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, flag, logger)
    }

    await logNotification(container, {
      to,
      type: "return_processed",
      reference_id: returnId ?? orderId,
      reference_type: "return",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: {
        order_id: orderId,
        return_id: returnId,
        stage: input.stage ?? null,
        status: returnData?.status ?? null,
        refund_amount: refundAmount,
      },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email retur ${orderId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Refund processed                                                            */
/* -------------------------------------------------------------------------- */

type FetchedPayment = {
  id?: string
  amount?: unknown
  refunds?: Array<{ id?: string; amount?: unknown; note?: string | null }> | null
}

const fetchPaymentRefunds = async (
  container: MedusaContainer,
  paymentId: string
): Promise<FetchedPayment | undefined> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  try {
    const { data } = await query.graph({
      entity: "payment",
      fields: ["id", "amount", "refunds.id", "refunds.amount", "refunds.note"],
      filters: { id: paymentId },
    })
    return (data?.[0] as FetchedPayment) ?? undefined
  } catch {
    return undefined
  }
}

export const notifyRefundProcessed = async (
  container: MedusaContainer,
  paymentId: string,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const orderId = await resolveOrderIdFromPayment(container, paymentId)

    if (!orderId) {
      logger.warn(
        `[email-notification] Tidak dapat menemukan order untuk refund payment ${paymentId}.`
      )
      return { sent: false, error: "Order untuk payment tidak ditemukan." }
    }

    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(
        `[email-notification] Order ${orderId} (refund ${paymentId}) tidak ditemukan.`
      )
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    const payment = await fetchPaymentRefunds(container, paymentId)
    const refunds = payment?.refunds ?? []
    const latestRefund = refunds.length ? refunds[refunds.length - 1] : undefined

    const flag = `${REFUND_PROCESSED_FLAG_PREFIX}${latestRefund?.id ?? paymentId}`
    if (!options.force && metadata[flag]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email refund dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const refundAmount =
      toNumber(latestRefund?.amount) || toNumber(payment?.amount) || toNumber(order.total)
    const paymentMethod = await resolveOrderPaymentProvider(container, orderId)
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      "refund_processed",
      buildCustomContext(order, storefront, {
        status: "Dana Dikembalikan",
        refund_amount: formatAmount(refundAmount, order.currency_code),
      }),
      renderRefundProcessedEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        refund_amount: refundAmount,
        currency_code: order.currency_code,
        payment_method: paymentMethod,
        note: latestRefund?.note ?? null,
        orders_url: `${storefront}/id/account/orders/details/${order.id}`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, flag, logger)
    }

    await logNotification(container, {
      to,
      type: "refund_processed",
      reference_id: latestRefund?.id ?? paymentId,
      reference_type: "refund",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: {
        order_id: orderId,
        payment_id: paymentId,
        refund_id: latestRefund?.id ?? null,
        refund_amount: refundAmount,
        currency: order.currency_code,
      },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email refund ${paymentId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Dispute / complaint status update                                           */
/* -------------------------------------------------------------------------- */

export type DisputeUpdateInput = {
  order_id: string
  dispute_id: string
  /** Which dispute status change triggered this email. */
  stage: DisputeEmailStage
  type: string
  resolution?: string | null
  is_cod?: boolean
  reason_detail?: string | null
  admin_note?: string | null
  rejection_reason?: string | null
  refund_amount?: number | null
  refund_method?: string | null
  currency_code?: string | null
  refund_bank_name?: string | null
  refund_account_number?: string | null
  refund_account_holder?: string | null
}

export const notifyDisputeUpdate = async (
  container: MedusaContainer,
  input: DisputeUpdateInput,
  options: NotifyOptions = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = input.order_id

  try {
    const order = await fetchOrder(container, orderId)

    if (!order) {
      logger.warn(`[email-notification] Order ${orderId} tidak ditemukan (dispute).`)
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    const flag = `${DISPUTE_UPDATE_FLAG_PREFIX}${input.dispute_id}:${input.stage}`
    if (!options.force && metadata[flag]) {
      return { sent: false, skipped: true }
    }

    const to = (options.overrideTo || order.email || order.customer?.email || "").trim()
    if (!to) {
      logger.warn(
        `[email-notification] Order ${orderId} tidak punya email customer, email dispute dilewati.`
      )
      return { sent: false, skipped: true }
    }

    const refundMethod = input.refund_method
      ? (REFUND_METHOD_LABEL as Record<string, string>)[input.refund_method] ??
        input.refund_method
      : null
    const storefront = getStorefrontUrl()

    const rendered = await applyCustomTemplate(
      container,
      disputeStageTrigger(input.stage),
      buildCustomContext(order, storefront, {
        status: input.stage,
        refund_amount:
          typeof input.refund_amount === "number" && input.refund_amount > 0
            ? formatAmount(input.refund_amount, input.currency_code ?? order.currency_code)
            : "",
        rejection_reason: input.rejection_reason ?? "",
        bank_name: input.refund_bank_name ?? "",
        account_number: input.refund_account_number ?? "",
        account_holder: input.refund_account_holder ?? "",
      }),
      renderDisputeUpdateEmail({
        customer_name: fullName(order.customer),
        order_id: order.id,
        order_display_id: order.display_id,
        dispute_id: input.dispute_id,
        type: input.type,
        resolution: input.resolution ?? null,
        stage: input.stage,
        is_cod: input.is_cod ?? false,
        reason_detail: input.reason_detail ?? null,
        admin_note: input.admin_note ?? null,
        rejection_reason: input.rejection_reason ?? null,
        refund_amount: input.refund_amount ?? null,
        refund_method: refundMethod,
        currency_code: input.currency_code ?? order.currency_code,
        refund_bank_name: input.refund_bank_name ?? null,
        refund_account_number: input.refund_account_number ?? null,
        refund_account_holder: input.refund_account_holder ?? null,
        orders_url: `${storefront}/id/account/orders/details/${order.id}`,
      })
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (result.delivered) {
      await markOrderFlag(container, orderId, metadata, flag, logger)
    }

    await logNotification(container, {
      to,
      type: disputeStageTrigger(input.stage),
      reference_id: input.dispute_id,
      reference_type: "dispute",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: {
        order_id: orderId,
        dispute_id: input.dispute_id,
        stage: input.stage,
        type: input.type,
        is_cod: Boolean(input.is_cod),
        refund_amount: input.refund_amount ?? null,
      },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim email dispute ${input.dispute_id}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}

/* -------------------------------------------------------------------------- */
/* Sample / test email                                                         */
/* -------------------------------------------------------------------------- */

export const sendSampleNotification = async (
  container: MedusaContainer,
  to?: string
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const target = (to || process.env.EMAIL_USER || process.env.EMAIL_FROM || "").trim()

  if (!target) {
    return { sent: false, error: "Alamat tujuan email tidak tersedia." }
  }

  const storefront = getStorefrontUrl()
  const rendered = renderSampleEmail({ to: target, storefront_url: storefront })

  const result = await sendHtmlEmail({
    to: target,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  })

  logger.info(
    `[email-notification] Email uji coba ${result.delivered ? "terkirim" : "gagal"} ke ${target}.`
  )

  await logNotification(container, {
    to: target,
    type: "sample",
    reference_id: null,
    reference_type: null,
    subject: rendered.subject,
    status: result.delivered ? "sent" : "failed",
    error: result.error ?? null,
    message_id: result.messageId ?? null,
    payload: { storefront_url: storefront },
  })

  return { sent: result.delivered, error: result.error }
}

/* -------------------------------------------------------------------------- */
/* Admin-created custom email type (manual / on-demand send)                   */
/* -------------------------------------------------------------------------- */

/**
 * Sends an admin-created email type. When an `order_id` is provided the order
 * data fills the template placeholders; otherwise only the generic values
 * (e.g. {{storefront_url}}, {{date}}) are available.
 */
export const sendCustomNotification = async (
  container: MedusaContainer,
  templateId: string,
  options: { order_id?: string; to?: string } = {}
): Promise<NotificationResult> => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const service = resolveEmailNotificationService(container)
    const template = await service
      .retrieveEmailNotificationType(templateId)
      .catch(() => undefined)

    if (!template) {
      logger.warn(`[email-notification] Tipe email ${templateId} tidak ditemukan.`)
      return { sent: false, error: "Tipe email tidak ditemukan." }
    }

    const storefront = getStorefrontUrl()
    const order = options.order_id
      ? await fetchOrder(container, options.order_id)
      : undefined

    if (options.order_id && !order) {
      return { sent: false, error: "Order tidak ditemukan." }
    }

    const to = (options.to || order?.email || order?.customer?.email || "").trim()
    if (!to) {
      return { sent: false, error: "Alamat email tujuan tidak tersedia." }
    }

    const rendered = renderCustomEmail(
      { name: template.name, subject: template.subject, body: template.body },
      buildCustomContext(order, storefront)
    )

    const result = await sendHtmlEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    await logNotification(container, {
      to,
      type: `custom:${template.key}`,
      reference_id: order?.id ?? template.id,
      reference_type: order ? "order" : "email_type",
      subject: rendered.subject,
      status: result.delivered ? "sent" : "failed",
      error: result.error ?? null,
      message_id: result.messageId ?? null,
      payload: {
        email_type_id: template.id,
        email_type_key: template.key,
        order_id: order?.id ?? null,
      },
    })

    return { sent: result.delivered, error: result.error }
  } catch (error) {
    logger.warn(
      `[email-notification] Gagal mengirim tipe email ${templateId}: ${
        (error as Error)?.message
      }`
    )
    return { sent: false, error: (error as Error)?.message }
  }
}
