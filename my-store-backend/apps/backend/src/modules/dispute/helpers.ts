/**
 * Shared business rules for the Order Dispute module.
 *
 * Everything here is pure (no container / DB access) so it can be reused by the
 * store route, the admin route and the notification emails without pulling in
 * Medusa services.
 */

export const DISPUTE_TYPES = [
  "return",
  "refund",
  "complaint",
  "cod_dispute",
] as const
export type DisputeType = (typeof DISPUTE_TYPES)[number]

export const DISPUTE_STATUSES = [
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "item_returning",
  "received",
  "refund_recorded",
  "resolved",
] as const
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number]

export const DISPUTE_RESOLUTIONS = ["return_item", "refund"] as const
export type DisputeResolution = (typeof DISPUTE_RESOLUTIONS)[number]

export const REFUND_METHODS = [
  "bank_transfer",
  "ewallet",
  "gateway",
  "cash_on_delivery",
  "other",
] as const
export type RefundMethod = (typeof REFUND_METHODS)[number]

export const DISPUTE_TYPE_LABEL: Record<DisputeType, string> = {
  return: "Retur Barang",
  refund: "Pengajuan Refund",
  complaint: "Komplain",
  cod_dispute: "Kendala COD",
}

export const DISPUTE_STATUS_LABEL: Record<DisputeStatus, string> = {
  submitted: "Diajukan",
  under_review: "Sedang Ditinjau",
  approved: "Disetujui",
  rejected: "Ditolak",
  item_returning: "Barang Dikirim Balik",
  received: "Barang Diterima",
  refund_recorded: "Refund Tercatat",
  resolved: "Selesai",
}

export const REFUND_METHOD_LABEL: Record<RefundMethod, string> = {
  bank_transfer: "Transfer Bank",
  ewallet: "E-Wallet",
  gateway: "Payment Gateway",
  cash_on_delivery: "Tunai (COD)",
  other: "Lainnya",
}

/**
 * Metadata keys under which a customer stores their refund bank account
 * (`customer.metadata`). Shared by the store + admin routes and mirrored by the
 * storefront `lib/util/refund-account.ts` so the field names never drift.
 */
export const REFUND_ACCOUNT_METADATA_KEYS = {
  bank_name: "refund_bank_name",
  account_number: "refund_account_number",
  account_holder: "refund_account_holder",
} as const

export type RefundAccountSnapshot = {
  bank_name: string | null
  account_number: string | null
  account_holder: string | null
}

/** Reads the customer's saved refund account from their metadata (or nulls). */
export const readRefundAccount = (
  metadata?: Record<string, unknown> | null
): RefundAccountSnapshot => {
  const meta = metadata ?? {}
  const read = (key: string): string | null => {
    const value = meta[key]
    return typeof value === "string" && value.trim() ? value.trim() : null
  }

  return {
    bank_name: read(REFUND_ACCOUNT_METADATA_KEYS.bank_name),
    account_number: read(REFUND_ACCOUNT_METADATA_KEYS.account_number),
    account_holder: read(REFUND_ACCOUNT_METADATA_KEYS.account_holder),
  }
}

/** Statuses that still occupy an "open" slot and block a duplicate request. */
export const ACTIVE_DISPUTE_STATUSES: DisputeStatus[] = [
  "submitted",
  "under_review",
  "approved",
  "item_returning",
  "received",
]

export const isTerminalStatus = (status: string): boolean =>
  status === "rejected" || status === "resolved"

export const isActiveStatus = (status: string): boolean =>
  ACTIVE_DISPUTE_STATUSES.includes(status as DisputeStatus)

/**
 * Allowed status transitions for the review endpoint. A dispute may move
 * forward along the happy path, or jump to `rejected` while still under review.
 */
export const STATUS_TRANSITIONS: Record<DisputeStatus, DisputeStatus[]> = {
  submitted: ["under_review", "approved", "rejected"],
  under_review: ["approved", "rejected"],
  approved: ["item_returning", "refund_recorded", "resolved"],
  rejected: [],
  item_returning: ["received", "resolved"],
  received: ["refund_recorded", "resolved"],
  refund_recorded: ["resolved"],
  resolved: [],
}

export const canTransition = (
  from: string,
  to: string
): boolean => {
  const allowed = STATUS_TRANSITIONS[from as DisputeStatus]
  return Boolean(allowed && allowed.includes(to as DisputeStatus))
}

/* -------------------------------------------------------------------------- */
/* Order inspection                                                           */
/* -------------------------------------------------------------------------- */

export type DisputeOrderItemLike = {
  id?: string | null
  product_title?: string | null
  title?: string | null
  variant_title?: string | null
  quantity?: unknown
  unit_price?: unknown
  total?: unknown
}

export type DisputeOrderLike = {
  id: string
  display_id?: string | number | null
  customer_id?: string | null
  currency_code?: string | null
  status?: string | null
  payment_status?: string | null
  fulfillment_status?: string | null
  total?: unknown
  metadata?: Record<string, unknown> | null
  items?: DisputeOrderItemLike[] | null
  fulfillments?: Array<{ shipped_at?: string | null; delivered_at?: string | null }> | null
  payment_collections?: Array<{
    status?: string | null
    captured_amount?: unknown
    authorized_amount?: unknown
    payments?: Array<{
      provider_id?: string | null
      captured_at?: string | null
      captured_amount?: unknown
      authorized_amount?: unknown
    }> | null
  }> | null
}

export type CustomerOrderStage =
  | "to_pay"
  | "processing"
  | "shipped"
  | "completed"
  | "canceled"
  | "refunded"

const PAID_PAYMENT_STATUSES = new Set([
  "authorized",
  "partially_authorized",
  "captured",
  "partially_captured",
])
const PAID_COLLECTION_STATUSES = new Set([
  "authorized",
  "partially_authorized",
  "completed",
])
const REFUNDED_PAYMENT_STATUSES = new Set(["refunded", "partially_refunded"])
const DELIVERED_FULFILLMENT_STATUSES = new Set([
  "delivered",
  "partially_delivered",
])
const SHIPPED_FULFILLMENT_STATUSES = new Set(["shipped", "partially_shipped"])
const COD_HINTS = ["cod", "cash_on_delivery", "cash-on-delivery"]

export const toNumber = (value: unknown): number => {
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

export const isOrderPaid = (order: DisputeOrderLike): boolean => {
  if (order.payment_status && PAID_PAYMENT_STATUSES.has(order.payment_status)) {
    return true
  }

  return (order.payment_collections ?? []).some((collection) => {
    if (collection.status && PAID_COLLECTION_STATUSES.has(collection.status)) {
      return true
    }
    if (toNumber(collection.captured_amount) > 0) {
      return true
    }
    if (toNumber(collection.authorized_amount) > 0) {
      return true
    }
    return (collection.payments ?? []).some(
      (payment) =>
        Boolean(payment.captured_at) ||
        toNumber(payment.captured_amount) > 0 ||
        toNumber(payment.authorized_amount) > 0
    )
  })
}

/** Best-effort cash-on-delivery detection (metadata + payment provider id). */
export const isCodOrder = (order: DisputeOrderLike): boolean => {
  const metadata = (order.metadata ?? {}) as Record<string, unknown>
  const method = String(
    metadata.payment_method ?? metadata.paymentMethod ?? ""
  ).toLowerCase()

  if (COD_HINTS.some((hint) => method.includes(hint))) {
    return true
  }

  const providerIds = (order.payment_collections ?? []).flatMap((collection) =>
    (collection.payments ?? []).map((payment) =>
      (payment.provider_id ?? "").toLowerCase()
    )
  )

  return providerIds.some((providerId) =>
    COD_HINTS.some((hint) => providerId.includes(hint))
  )
}

export const deriveOrderStage = (order: DisputeOrderLike): CustomerOrderStage => {
  const status = order.status
  const payment = order.payment_status
  const fulfillment = order.fulfillment_status

  if (status === "canceled" || fulfillment === "canceled") {
    return "canceled"
  }

  if (payment && REFUNDED_PAYMENT_STATUSES.has(payment)) {
    return "refunded"
  }

  if (
    status === "completed" ||
    (fulfillment && DELIVERED_FULFILLMENT_STATUSES.has(fulfillment))
  ) {
    return "completed"
  }

  if (
    (fulfillment && SHIPPED_FULFILLMENT_STATUSES.has(fulfillment)) ||
    (order.fulfillments ?? []).some((entry) => Boolean(entry.shipped_at))
  ) {
    return "shipped"
  }

  if (isOrderPaid(order) || isCodOrder(order)) {
    return "processing"
  }

  return "to_pay"
}

/* -------------------------------------------------------------------------- */
/* Submission eligibility                                                     */
/* -------------------------------------------------------------------------- */

export type SubmissionCheck = { ok: true } | { ok: false; message: string }

/**
 * Guardrails for a new dispute:
 * - regular return/refund/complaint -> order must be shipped or completed
 * - cod_dispute -> order must be a COD order that is shipped (failed handover)
 *   or already canceled
 * A `refunded` order can no longer open a regular dispute.
 */
export const canSubmitDispute = (
  type: DisputeType,
  order: DisputeOrderLike
): SubmissionCheck => {
  const stage = deriveOrderStage(order)
  const cod = isCodOrder(order)

  if (type === "cod_dispute") {
    if (!cod) {
      return {
        ok: false,
        message: "Pengajuan kendala COD hanya berlaku untuk pesanan dengan metode COD.",
      }
    }
    if (stage !== "shipped" && stage !== "canceled") {
      return {
        ok: false,
        message:
          "Kendala COD hanya bisa diajukan saat paket sedang dikirim (gagal serah-terima) atau sudah dibatalkan.",
      }
    }
    return { ok: true }
  }

  if (stage === "refunded") {
    return {
      ok: false,
      message: "Pesanan ini sudah dalam proses pengembalian dana.",
    }
  }

  if (stage !== "shipped" && stage !== "completed") {
    return {
      ok: false,
      message:
        "Pengajuan retur/refund/komplain hanya bisa dilakukan untuk pesanan yang sudah dikirim atau selesai.",
    }
  }

  return { ok: true }
}

/* -------------------------------------------------------------------------- */
/* Item snapshot + refundable amount                                          */
/* -------------------------------------------------------------------------- */

export type DisputeItemSnapshot = {
  order_line_item_id: string | null
  title: string
  variant_title: string | null
  quantity: number
  unit_price: number
  total: number
}

export const buildItemsSnapshot = (
  order: DisputeOrderLike
): DisputeItemSnapshot[] =>
  (order.items ?? []).map((item) => ({
    order_line_item_id: item.id ?? null,
    title: (item.product_title || item.title || "Produk") as string,
    variant_title: item.variant_title ?? null,
    quantity: toNumber(item.quantity) || 1,
    unit_price: toNumber(item.unit_price),
    total: toNumber(item.total),
  }))

/** Refund ceiling: sum of the requested lines, or the whole order total. */
export const computeRefundableAmount = (
  items: DisputeItemSnapshot[],
  orderTotal: number
): number => {
  const sum = items.reduce((acc, item) => acc + item.total, 0)
  if (sum > 0) {
    return Math.round(sum)
  }
  return Math.round(orderTotal)
}

export type RequestedItemInput = {
  order_line_item_id?: string
  quantity?: number
}

/**
 * Resolves the lines the customer asked to include. When nothing is selected
 * the whole order is used. Quantities are clamped against the ordered amount so
 * a crafted payload can never request more than was bought.
 */
export const resolveRequestedItems = (
  requested: RequestedItemInput[] | undefined,
  allItems: DisputeItemSnapshot[]
): { items: DisputeItemSnapshot[]; ok: boolean; message?: string } => {
  if (!requested || requested.length === 0) {
    if (allItems.length === 0) {
      return { items: [], ok: false, message: "Pesanan ini tidak memiliki item." }
    }
    return { items: allItems, ok: true }
  }

  const items: DisputeItemSnapshot[] = []
  for (const entry of requested) {
    const source = allItems.find(
      (item) => item.order_line_item_id === entry.order_line_item_id
    )
    if (!source) {
      return {
        items: [],
        ok: false,
        message: "Item yang dipilih tidak ditemukan pada pesanan ini.",
      }
    }

    const quantity = entry.quantity ?? source.quantity
    if (quantity <= 0 || quantity > source.quantity) {
      return {
        items: [],
        ok: false,
        message: `Jumlah untuk "${source.title}" tidak valid.`,
      }
    }

    items.push({
      ...source,
      quantity,
      total: Math.round(source.unit_price * quantity),
    })
  }

  return { items, ok: true }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)
