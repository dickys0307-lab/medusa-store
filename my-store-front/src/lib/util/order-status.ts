import { HttpTypes } from "@medusajs/types"

/**
 * Single source of truth for mapping Medusa's order / payment / fulfilment
 * status trio into a friendly, customer-facing order status.
 *
 * Never render the raw API values (`pending`, `not_paid`, `not_fulfilled`…)
 * directly — always derive the label + badge from this module.
 */
export type CustomerOrderStatus =
  | "to_pay"
  | "processing"
  | "shipped"
  | "completed"
  | "canceled"
  | "refunded"

export type OrderStatusTone =
  | "amber"
  | "indigo"
  | "violet"
  | "emerald"
  | "rose"
  | "neutral"

/** Soft pill badge surface classes per semantic tone. */
export const ORDER_STATUS_BADGE_CLASS: Record<OrderStatusTone, string> = {
  amber: "bg-[#FEF3C7] text-[#92400E]",
  indigo: "bg-[#E0E7FF] text-[#3730A3]",
  violet: "bg-[#EDE9FE] text-[#5B21B6]",
  emerald: "bg-[#DCFCE7] text-[#166534]",
  rose: "bg-[#FEE2E2] text-[#991B1B]",
  neutral: "bg-[#F1F5F9] text-[#475569]",
}

export const ORDER_STATUS_DOT_CLASS: Record<OrderStatusTone, string> = {
  amber: "bg-[#D97706]",
  indigo: "bg-[#4F46E5]",
  violet: "bg-[#7C3AED]",
  emerald: "bg-[#16A34A]",
  rose: "bg-[#DC2626]",
  neutral: "bg-[#64748B]",
}

type OrderStatusMeta = {
  label: string
  description: string
  tone: OrderStatusTone
}

export const ORDER_STATUS_META: Record<CustomerOrderStatus, OrderStatusMeta> = {
  to_pay: {
    label: "Menunggu Bayar",
    description: "Selesaikan pembayaran agar pesananmu segera kami proses.",
    tone: "amber",
  },
  processing: {
    label: "Diproses",
    description: "Pembayaran diterima. Pesananmu sedang kami siapkan.",
    tone: "indigo",
  },
  shipped: {
    label: "Dikirim",
    description: "Pesananmu sedang dalam perjalanan ke alamat pengiriman.",
    tone: "violet",
  },
  completed: {
    label: "Selesai",
    description: "Pesanan sudah diterima. Terima kasih sudah berbelanja!",
    tone: "emerald",
  },
  canceled: {
    label: "Dibatalkan",
    description: "Pesanan ini dibatalkan dan tidak akan diproses.",
    tone: "neutral",
  },
  refunded: {
    label: "Dana Dikembalikan",
    description: "Pembayaran pesanan ini telah dikembalikan kepadamu.",
    tone: "rose",
  },
}

const PAID_PAYMENT_STATUSES = new Set<string>([
  "authorized",
  "partially_authorized",
  "captured",
  "partially_captured",
])

/**
 * Payment collection statuses that already represent money locked in by the
 * gateway (Midtrans/Xendit). `authorized`/`partially_authorized` are included
 * because the payment is confirmed before the capture webhook lands.
 */
const PAID_COLLECTION_STATUSES = new Set<string>([
  "authorized",
  "partially_authorized",
  "completed",
])

const REFUNDED_PAYMENT_STATUSES = new Set<string>([
  "refunded",
  "partially_refunded",
])

const DELIVERED_FULFILLMENT_STATUSES = new Set<string>([
  "delivered",
  "partially_delivered",
])

const SHIPPED_FULFILLMENT_STATUSES = new Set<string>([
  "shipped",
  "partially_shipped",
])

const COD_HINTS = ["cod", "cash_on_delivery", "cash-on-delivery"]

/**
 * True when the order's payment has been settled (captured) OR already
 * authorized/confirmed by the payment gateway.
 */
export const isOrderPaid = (order: HttpTypes.StoreOrder): boolean => {
  if (PAID_PAYMENT_STATUSES.has(order.payment_status)) {
    return true
  }

  // The order-level `payment_status` can lag behind the underlying payment
  // collection right after a Midtrans/Xendit checkout (the capture webhook is
  // still in flight). Fall back to the collection + payment records so an
  // already paid order is never stuck on "Menunggu Bayar".
  return (order.payment_collections ?? []).some((collection) => {
    if (PAID_COLLECTION_STATUSES.has(collection.status)) {
      return true
    }

    if ((collection.captured_amount ?? 0) > 0) {
      return true
    }

    if ((collection.authorized_amount ?? 0) > 0) {
      return true
    }

    return (collection.payments ?? []).some(
      (payment) =>
        Boolean(payment.captured_at) ||
        (payment.captured_amount ?? 0) > 0 ||
        (payment.authorized_amount ?? 0) > 0
    )
  })
}

/**
 * Best-effort cash-on-delivery detection. A settled-on-delivery order may be
 * processed before money changes hands, so it never sits in "Menunggu Bayar".
 */
export const isCodOrder = (order: HttpTypes.StoreOrder): boolean => {
  const metadata = (order.metadata ?? {}) as Record<string, unknown>
  const method = String(
    metadata.payment_method ?? metadata.paymentMethod ?? ""
  ).toLowerCase()

  if (COD_HINTS.some((hint) => method.includes(hint))) {
    return true
  }

  const providerIds = (order.payment_collections ?? []).flatMap((collection) =>
    (collection.payments ?? []).map((payment) => payment.provider_id ?? "")
  )

  return providerIds.some((providerId) =>
    COD_HINTS.some((hint) => providerId.toLowerCase().includes(hint))
  )
}

/**
 * Ordered evaluation of an order into a single customer-facing status.
 * Priority: canceled → refunded → completed → shipped → processing → to_pay.
 */
export const getCustomerOrderStatus = (
  order: HttpTypes.StoreOrder
): CustomerOrderStatus => {
  const status = order.status
  const payment = order.payment_status
  const fulfillment = order.fulfillment_status

  if (status === "canceled" || fulfillment === "canceled") {
    return "canceled"
  }

  if (REFUNDED_PAYMENT_STATUSES.has(payment)) {
    return "refunded"
  }

  if (status === "completed" || DELIVERED_FULFILLMENT_STATUSES.has(fulfillment)) {
    return "completed"
  }

  if (
    SHIPPED_FULFILLMENT_STATUSES.has(fulfillment) ||
    (order.fulfillments ?? []).some((entry) => Boolean(entry.shipped_at))
  ) {
    return "shipped"
  }

  if (isOrderPaid(order) || isCodOrder(order)) {
    return "processing"
  }

  return "to_pay"
}

export const getOrderStatusMeta = (order: HttpTypes.StoreOrder): OrderStatusMeta =>
  ORDER_STATUS_META[getCustomerOrderStatus(order)]

/**
 * Single source of truth for "is this order eligible for a product review?".
 *
 * Deliberately reuses the exact same "Selesai" rule that drives the order
 * header, order list badge and timeline (`getCustomerOrderStatus`), so the
 * review section can never disagree with the status shown above it. An order
 * is reviewable once it is completed — either `status === "completed"` or the
 * fulfillment has been delivered (`delivered` / `partially_delivered`).
 */
export const isOrderReviewable = (order: HttpTypes.StoreOrder): boolean =>
  getCustomerOrderStatus(order) === "completed"

/** Statuses a customer is still allowed to self-cancel from. */
const CANCELLABLE_STATUSES = new Set<CustomerOrderStatus>(["to_pay", "processing"])

/**
 * Single source of truth for "can the customer still cancel this order?".
 *
 * Reuses the same status derivation that drives every badge/tab so the cancel
 * button can never appear on an order the backend would reject. Only orders
 * still awaiting payment or being processed are cancellable — once shipped (or
 * completed / canceled / refunded) the action is no longer offered.
 */
export const isOrderCancellable = (order: HttpTypes.StoreOrder): boolean =>
  CANCELLABLE_STATUSES.has(getCustomerOrderStatus(order))

/* -------------------------------------------------------------------------- */
/* Tabs                                                                       */
/* -------------------------------------------------------------------------- */

export type OrderTabKey =
  | "all"
  | "to_pay"
  | "processing"
  | "shipped"
  | "completed"

export const ORDER_TABS: { key: OrderTabKey; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "to_pay", label: "Menunggu Bayar" },
  { key: "processing", label: "Diproses" },
  { key: "shipped", label: "Dikirim" },
  { key: "completed", label: "Selesai" },
]

type OrderTabKeyWithoutAll = Exclude<OrderTabKey, "all">

/**
 * Resolves which tab an order belongs to. Canceled/refunded orders are not
 * forced into a progress tab — they only surface under "Semua".
 */
export const getOrderTabKey = (
  order: HttpTypes.StoreOrder
): OrderTabKeyWithoutAll | null => {
  const status = getCustomerOrderStatus(order)

  if (status === "canceled" || status === "refunded") {
    return null
  }

  return status
}

export const countOrdersByTab = (
  orders: HttpTypes.StoreOrder[]
): Record<OrderTabKey, number> => {
  const counts: Record<OrderTabKey, number> = {
    all: orders.length,
    to_pay: 0,
    processing: 0,
    shipped: 0,
    completed: 0,
  }

  for (const order of orders) {
    const tab = getOrderTabKey(order)
    if (tab) {
      counts[tab] += 1
    }
  }

  return counts
}

export const filterOrdersByTab = (
  orders: HttpTypes.StoreOrder[],
  tab: OrderTabKey
): HttpTypes.StoreOrder[] => {
  if (tab === "all") {
    return orders
  }

  return orders.filter((order) => getOrderTabKey(order) === tab)
}

export const ORDER_TAB_EMPTY_STATE: Record<
  OrderTabKey,
  { title: string; description: string }
> = {
  all: {
    title: "Belum ada pesanan",
    description: "Yuk mulai belanja — semua pesananmu akan muncul di sini.",
  },
  to_pay: {
    title: "Tidak ada pesanan yang menunggu pembayaran",
    description: "Semua tagihanmu sudah beres. Terima kasih!",
  },
  processing: {
    title: "Belum ada pesanan yang sedang diproses",
    description: "Pesanan yang sudah dibayar akan tampil di sini.",
  },
  shipped: {
    title: "Belum ada pesanan yang sedang dikirim",
    description: "Pesanan yang sudah dikirim akan tampil di sini.",
  },
  completed: {
    title: "Belum ada pesanan yang selesai",
    description: "Riwayat pesanan yang tuntas akan muncul di sini.",
  },
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                   */
/* -------------------------------------------------------------------------- */

export type OrderTimelineStepKey =
  | "created"
  | "paid"
  | "processing"
  | "shipped"
  | "completed"

export type OrderTimelineStepState = "done" | "current" | "upcoming"

export type OrderTimelineStep = {
  key: OrderTimelineStepKey
  label: string
  state: OrderTimelineStepState
}

export const ORDER_TIMELINE_STEPS: {
  key: OrderTimelineStepKey
  label: string
}[] = [
  { key: "created", label: "Dibuat" },
  { key: "paid", label: "Dibayar" },
  { key: "processing", label: "Diproses" },
  { key: "shipped", label: "Dikirim" },
  { key: "completed", label: "Selesai" },
]

const STATUS_STEP_INDEX: Record<CustomerOrderStatus, number> = {
  to_pay: 1,
  processing: 2,
  shipped: 3,
  completed: 4,
  canceled: 0,
  refunded: 1,
}

export const getOrderTimeline = (
  order: HttpTypes.StoreOrder
): OrderTimelineStep[] => {
  const status = getCustomerOrderStatus(order)
  const halted = status === "canceled" || status === "refunded"
  const currentIndex = STATUS_STEP_INDEX[status]

  return ORDER_TIMELINE_STEPS.map((step, index) => {
    if (halted) {
      return { ...step, state: index === 0 ? "done" : "upcoming" }
    }

    if (status === "completed") {
      return { ...step, state: "done" }
    }

    if (index < currentIndex) {
      return { ...step, state: "done" }
    }

    if (index === currentIndex) {
      return { ...step, state: "current" }
    }

    return { ...step, state: "upcoming" }
  })
}

/* -------------------------------------------------------------------------- */
/* Formatting helpers                                                         */
/* -------------------------------------------------------------------------- */

/** Short, readable date such as "3 Des 2026". */
export const formatOrderDate = (value?: string | Date | null): string => {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

/** Date + time such as "3 Des 2026, 14:05". */
export const formatOrderDateTime = (value?: string | Date | null): string => {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

/** Human-readable variant label, falling back to the variant title. */
export const getItemVariantLabel = (
  item: HttpTypes.StoreOrderLineItem
): string => {
  const options = item.variant?.options
    ?.map((option) => option.value)
    .filter(Boolean)

  if (options && options.length > 0) {
    return options.join(" · ")
  }

  return item.variant_title && item.variant_title !== "Default variant"
    ? item.variant_title
    : ""
}

export const getOrderItemCount = (order: HttpTypes.StoreOrder): number =>
  order.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0
