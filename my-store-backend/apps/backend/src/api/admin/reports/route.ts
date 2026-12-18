import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

import { DISPUTE_MODULE } from "../../../modules/dispute"
import DisputeModuleService from "../../../modules/dispute/service"
import {
  deriveOrderStage,
  DISPUTE_STATUS_LABEL,
  DISPUTE_TYPE_LABEL,
  toNumber,
  type CustomerOrderStage,
  type DisputeOrderLike,
} from "../../../modules/dispute/helpers"
import { REVIEW_MODULE } from "../../../modules/review"
import ReviewModuleService from "../../../modules/review/service"
import {
  clampRating,
  computeReviewSummary,
  type ReviewSummary,
} from "../../../modules/review/helpers"

/**
 * GET /admin/reports
 *
 * Aggregated admin reports for the Norda store. One endpoint, three report
 * types selected via `?type=`:
 *
 *   - sales        : orders, revenue, AOV and status breakdown (from..to)
 *   - inventory    : SKUs / stock levels, low-stock & out-of-stock
 *   - aftersales   : disputes (retur/refund/komplain/COD) + product reviews
 *
 * All date filters use the entity `created_at`. Every branch is wrapped so a
 * single failing sub-query degrades to an empty section instead of 500-ing the
 * whole report — the admin UI always gets a renderable payload.
 */

export type ReportType = "sales" | "inventory" | "aftersales"

// Stock buckets — a single source of truth shared by the table, the summary
// cards and the CSV export so the numbers on screen always agree with the file:
//   Stok Aman    : stok > 100
//   Stok Cukup   : 20 <= stok <= 100
//   Stok Menipis : 0 < stok < 20
//   Stok Habis   : stok <= 0
const AMPLE_STOCK_THRESHOLD = 100
const LOW_STOCK_THRESHOLD = 20

const STOCK_AVAILABILITY_VALUES: StockAvailability[] = [
  "in_stock",
  "sufficient_stock",
  "low_stock",
  "out_of_stock",
]

const classifyStock = (quantity: number): StockAvailability => {
  if (quantity <= 0) {
    return "out_of_stock"
  }
  if (quantity < LOW_STOCK_THRESHOLD) {
    return "low_stock"
  }
  if (quantity > AMPLE_STOCK_THRESHOLD) {
    return "in_stock"
  }
  return "sufficient_stock"
}

/* -------------------------------------------------------------------------- */
/* Shared types                                                               */
/* -------------------------------------------------------------------------- */

type SalesRow = {
  id: string
  display_id: number | null
  created_at: string
  customer_name: string
  customer_email: string | null
  stage: CustomerOrderStage | "unknown"
  status: string | null
  payment_status: string | null
  fulfillment_status: string | null
  items_count: number
  total: number
  currency_code: string
}

type SalesSummary = {
  total_revenue: number
  order_count: number
  average_order_value: number
  paid_order_count: number
  status_counts: Record<string, number>
}

type SalesReport = {
  summary: SalesSummary
  rows: SalesRow[]
}

type StockAvailability =
  | "in_stock"
  | "sufficient_stock"
  | "low_stock"
  | "out_of_stock"

type InventoryRow = {
  variant_id: string
  sku: string | null
  variant_title: string
  product_id: string | null
  product_title: string
  product_status: string | null
  inventory_quantity: number
  availability: StockAvailability
}

type InventorySummary = {
  total_skus: number
  ready_stock: number
  sufficient_stock: number
  low_stock: number
  out_of_stock: number
}

type InventoryReport = {
  summary: InventorySummary
  rows: InventoryRow[]
}

type AfterSalesSummary = {
  disputes: {
    total: number
    by_status: Record<string, number>
    by_type: Record<string, number>
    open: number
  }
  reviews: ReviewSummary & {
    published_count: number
    pending_count: number
    hidden_count: number
    low_rated_products: Array<{
      product_id: string
      average_rating: number
      review_count: number
    }>
  }
}

type AfterSalesRow = {
  id: string
  source: "dispute" | "review"
  created_at: string
  order_display_id: number | null
  title: string
  status: string
  status_label: string
}

type AfterSalesReport = {
  summary: AfterSalesSummary
  rows: AfterSalesRow[]
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

interface QueryGraph {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
    pagination?: { skip?: number; take?: number }
  }) => Promise<{ data?: unknown[] }>
}

const parseDateParam = (value: unknown): string | null => {
  if (typeof value !== "string" || !value.trim()) {
    return null
  }
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

const isDefined = (value: unknown): value is string | number =>
  value !== null && value !== undefined && value !== ""

const buildDateFilter = (from: string | null, to: string | null) => {
  const filter: Record<string, unknown> = {}
  if (from || to) {
    filter.created_at = {}
    if (from) {
      ;(filter.created_at as Record<string, unknown>).$gte = from
    }
    if (to) {
      ;(filter.created_at as Record<string, unknown>).$lte = to
    }
  }
  return filter
}

const toStageLabel = (stage: CustomerOrderStage | "unknown"): string => {
  switch (stage) {
    case "to_pay":
      return "Menunggu Bayar"
    case "processing":
      return "Diproses"
    case "shipped":
      return "Dikirim"
    case "completed":
      return "Selesai"
    case "canceled":
      return "Dibatalkan"
    case "refunded":
      return "Dikembalikan"
    default:
      return "Tidak Diketahui"
  }
}

const STAGE_KEYS: CustomerOrderStage[] = [
  "to_pay",
  "processing",
  "shipped",
  "completed",
  "canceled",
  "refunded",
]

/* -------------------------------------------------------------------------- */
/* Sales & Orders                                                             */
/* -------------------------------------------------------------------------- */

const SALES_ORDER_FIELDS = [
  "id",
  "display_id",
  "created_at",
  "customer_id",
  "currency_code",
  "status",
  "payment_status",
  "fulfillment_status",
  "total",
  "items.id",
  "items.quantity",
  "customer.email",
  "customer.first_name",
  "customer.last_name",
  "payment_collections.status",
  "payment_collections.captured_amount",
  "payment_collections.authorized_amount",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.captured_at",
  "payment_collections.payments.captured_amount",
  "payment_collections.payments.authorized_amount",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "metadata",
]

const buildSalesReport = async (
  container: MedusaContainer,
  from: string | null,
  to: string | null,
  statusFilter: CustomerOrderStage | null
): Promise<SalesReport> => {
  const query = container.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)

  type SalesOrderLike = DisputeOrderLike & {
    created_at?: string | Date | null
    customer?: {
      first_name?: string | null
      last_name?: string | null
      email?: string | null
    } | null
  }

  let orders: SalesOrderLike[] = []
  try {
    const result = await query.graph({
      entity: "order",
      fields: SALES_ORDER_FIELDS,
      filters: buildDateFilter(from, to),
      pagination: { skip: 0, take: 1000 },
    })
    orders = (result.data as SalesOrderLike[]) ?? []
  } catch {
    orders = []
  }

  const allRows: SalesRow[] = orders.map((order) => {
    const stage = deriveOrderStage(order) as CustomerOrderStage
    const customer = order.customer as
      | { first_name?: string | null; last_name?: string | null; email?: string | null }
      | undefined
    const fullName = [customer?.first_name, customer?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim()
    const itemsCount = (order.items ?? []).reduce(
      (sum, item) => sum + toNumber(item.quantity),
      0
    )

    return {
      id: order.id,
      display_id: isDefined(order.display_id)
        ? Number(order.display_id)
        : null,
      created_at: String(order.created_at ?? ""),
      customer_name: fullName || "Pelanggan Norda",
      customer_email: customer?.email ?? null,
      stage,
      status: order.status ?? null,
      payment_status: order.payment_status ?? null,
      fulfillment_status: order.fulfillment_status ?? null,
      items_count: itemsCount,
      total: toNumber(order.total),
      currency_code: order.currency_code ?? "idr",
    }
  })

  // The status filter narrows the table — and therefore the CSV export — to a
  // single order stage. The summary metrics track the same filtered set so the
  // numbers on screen always match the rows that get downloaded. An empty
  // filter keeps the previous behaviour (every order in the date range).
  const rows = statusFilter
    ? allRows.filter((row) => row.stage === statusFilter)
    : allRows

  const status_counts: Record<string, number> = {}
  for (const key of STAGE_KEYS) {
    status_counts[toStageLabel(key)] = 0
  }
  for (const row of rows) {
    const label = toStageLabel(row.stage)
    status_counts[label] = (status_counts[label] ?? 0) + 1
  }

  // Revenue = sum of totals for orders that are not canceled/refunded and have
  // a captured/authorized payment (or are completed/shipped). This avoids
  // counting abandoned carts as revenue.
  const paidRows = rows.filter(
    (row) =>
      row.stage !== "canceled" &&
      row.stage !== "refunded" &&
      (row.stage === "completed" ||
        row.stage === "shipped" ||
        row.stage === "processing")
  )

  const total_revenue = paidRows.reduce((sum, row) => sum + row.total, 0)
  const order_count = rows.length
  const average_order_value =
    paidRows.length > 0
      ? Math.round(total_revenue / paidRows.length)
      : 0

  return {
    summary: {
      total_revenue,
      order_count,
      average_order_value,
      paid_order_count: paidRows.length,
      status_counts,
    },
    rows: [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
  }
}

/* -------------------------------------------------------------------------- */
/* Inventory & Stock                                                          */
/* -------------------------------------------------------------------------- */

const VARIANT_FIELDS = [
  "id",
  "sku",
  "title",
  "manage_inventory",
  "allow_backorder",
  "product.id",
  "product.title",
  "product.status",
]

/**
 * Computes real per-variant stock from the Inventory Module.
 *
 * `inventory_quantity` is NOT a column on the `product_variant` entity in
 * Medusa v2 — querying it yields `undefined` (which previously collapsed to 0
 * and mislabelled every variant as "Habis"). The authoritative value lives in
 * `inventory_level` (stocked_quantity - reserved_quantity), reached through the
 * `product_variant_inventory_item` link. We divide by the link's
 * `required_quantity` to get whole sellable units.
 */
const buildVariantStockMap = async (
  container: MedusaContainer,
  query: QueryGraph
): Promise<Map<string, number>> => {
  const variantStock = new Map<string, number>()

  try {
    const linksResult = await query.graph({
      entity: "product_variant_inventory_item",
      fields: ["variant_id", "inventory_item_id", "required_quantity"],
      filters: {},
      pagination: { skip: 0, take: 20000 },
    })
    const links = (linksResult.data as Array<{
      variant_id?: string | null
      inventory_item_id?: string | null
      required_quantity?: unknown
    }>) ?? []

    if (!links.length) {
      return variantStock
    }

    const itemIds = Array.from(
      new Set(
        links
          .map((link) => link.inventory_item_id)
          .filter((id): id is string => Boolean(id))
      )
    )

    const availableByItem = new Map<string, number>()
    if (itemIds.length) {
      const inventoryService = container.resolve<{
        listInventoryLevels: (
          filters: Record<string, unknown>,
          config?: Record<string, unknown>
        ) => Promise<
          Array<{
            inventory_item_id?: string | null
            stocked_quantity?: unknown
            reserved_quantity?: unknown
            available_quantity?: unknown
          }>
        >
      }>(Modules.INVENTORY)

      const levels = await inventoryService.listInventoryLevels({
        inventory_item_id: itemIds,
      })

      for (const level of levels) {
        const itemId = level.inventory_item_id
        if (!itemId) {
          continue
        }
        const hasAvailable =
          level.available_quantity !== null &&
          level.available_quantity !== undefined &&
          Number.isFinite(Number(level.available_quantity))
        const available = hasAvailable
          ? toNumber(level.available_quantity)
          : toNumber(level.stocked_quantity) - toNumber(level.reserved_quantity)
        availableByItem.set(itemId, (availableByItem.get(itemId) ?? 0) + available)
      }
    }

    for (const link of links) {
      const variantId = link.variant_id
      const itemId = link.inventory_item_id
      if (!variantId || !itemId) {
        continue
      }
      const perUnit = Math.max(1, Math.floor(toNumber(link.required_quantity)) || 1)
      const available = availableByItem.get(itemId) ?? 0
      const sellableUnits = Math.floor(available / perUnit)
      variantStock.set(variantId, (variantStock.get(variantId) ?? 0) + sellableUnits)
    }
  } catch {
    return variantStock
  }

  return variantStock
}

const buildInventoryReport = async (
  container: MedusaContainer,
  stockFilter: StockAvailability | null
): Promise<InventoryReport> => {
  const query = container.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)

  type VariantRecord = {
    id: string
    sku?: string | null
    title?: string | null
    manage_inventory?: boolean | null
    allow_backorder?: boolean | null
    product?: {
      id?: string | null
      title?: string | null
      status?: string | null
    } | null
  }

  let variants: VariantRecord[] = []
  let stockMap = new Map<string, number>()

  try {
    const [variantsResult, computedStock] = await Promise.all([
      query.graph({
        entity: "product_variant",
        fields: VARIANT_FIELDS,
        filters: {},
        pagination: { skip: 0, take: 5000 },
      }),
      buildVariantStockMap(container, query),
    ])
    variants = (variantsResult.data as VariantRecord[]) ?? []
    stockMap = computedStock
  } catch {
    variants = []
    stockMap = new Map()
  }

  const allRows: InventoryRow[] = variants.map((variant) => {
    // `manage_inventory: false` means the variant is not stock-tracked, so it is
    // always sellable regardless of the (empty) inventory levels.
    const isTracked = variant.manage_inventory !== false
    const quantity = stockMap.get(variant.id) ?? 0

    const availability: StockAvailability = isTracked
      ? classifyStock(quantity)
      : "in_stock"

    return {
      variant_id: variant.id,
      sku: variant.sku ?? null,
      variant_title: variant.title ?? "Varian",
      product_id: variant.product?.id ?? null,
      product_title: variant.product?.title ?? "Produk",
      product_status: variant.product?.status ?? null,
      inventory_quantity: quantity,
      availability,
    }
  })

  // The stock-status filter narrows the table — and therefore the CSV export —
  // to a single availability bucket. The summary cards track the same filtered
  // set (with the same thresholds) so the numbers on screen always agree with
  // the rows that get downloaded. An empty filter keeps the previous behaviour
  // (the whole catalogue).
  const rows = stockFilter
    ? allRows.filter((row) => row.availability === stockFilter)
    : allRows

  const summary: InventorySummary = {
    total_skus: rows.length,
    ready_stock: rows.filter((r) => r.availability === "in_stock").length,
    sufficient_stock: rows.filter((r) => r.availability === "sufficient_stock")
      .length,
    low_stock: rows.filter((r) => r.availability === "low_stock").length,
    out_of_stock: rows.filter((r) => r.availability === "out_of_stock").length,
  }

  return {
    summary,
    rows: [...rows].sort(
      (a, b) => a.inventory_quantity - b.inventory_quantity
    ),
  }
}

/* -------------------------------------------------------------------------- */
/* After-Sales & Reviews                                                      */
/* -------------------------------------------------------------------------- */

const buildAfterSalesReport = async (
  container: MedusaContainer,
  from: string | null,
  to: string | null
): Promise<AfterSalesReport> => {
  const disputeService =
    container.resolve<DisputeModuleService>(DISPUTE_MODULE)
  const reviewService = container.resolve<ReviewModuleService>(REVIEW_MODULE)

  const dateFilter = buildDateFilter(from, to)

  // ----- Disputes -----
  let disputes: Array<Record<string, unknown>> = []
  try {
    disputes = await disputeService.listOrderDisputes(
      { ...dateFilter },
      { order: { created_at: "DESC" }, take: 1000 }
    )
  } catch {
    disputes = []
  }

  const disputesByStatus: Record<string, number> = {}
  const disputesByType: Record<string, number> = {}
  let openDisputes = 0

  for (const dispute of disputes) {
    const status = String(dispute.status ?? "")
    const type = String(dispute.type ?? "")
    disputesByStatus[status] = (disputesByStatus[status] ?? 0) + 1
    if (type) {
      disputesByType[type] = (disputesByType[type] ?? 0) + 1
    }
    if (status !== "resolved" && status !== "rejected") {
      openDisputes += 1
    }
  }

  // ----- Reviews -----
  let reviews: Array<Record<string, unknown>> = []
  try {
    reviews = await reviewService.listProductReviews(
      { ...dateFilter },
      { order: { created_at: "DESC" }, take: 1000 }
    )
  } catch {
    reviews = []
  }

  const publishedReviews = reviews.filter(
    (r) => String(r.status ?? "") === "published"
  )
  const reviewSummary = computeReviewSummary(
    publishedReviews as Array<{ rating: unknown }>
  )

  const pendingCount = reviews.filter(
    (r) => String(r.status ?? "") === "pending_review"
  ).length
  const hiddenCount = reviews.filter(
    (r) => String(r.status ?? "") === "hidden"
  ).length

  // Products with published reviews, ranked by lowest average rating first.
  const productRatings = new Map<
    string,
    { sum: number; count: number }
  >()
  for (const review of publishedReviews) {
    const productId = String(review.product_id ?? "")
    const rating = clampRating(review.rating)
    if (!productId || rating == null) {
      continue
    }
    const existing = productRatings.get(productId) ?? { sum: 0, count: 0 }
    existing.sum += rating
    existing.count += 1
    productRatings.set(productId, existing)
  }

  const lowRatedProducts = Array.from(productRatings.entries())
    .map(([product_id, { sum, count }]) => ({
      product_id,
      average_rating: Math.round((sum / count) * 10) / 10,
      review_count: count,
    }))
    .sort((a, b) => a.average_rating - b.average_rating)
    .slice(0, 20)

  // ----- Combined rows (newest first) -----
  const disputeRows: AfterSalesRow[] = disputes.map((dispute) => ({
    id: String(dispute.id ?? ""),
    source: "dispute" as const,
    created_at: String(dispute.created_at ?? ""),
    order_display_id: isDefined(dispute.order_display_id)
      ? Number(dispute.order_display_id)
      : null,
    title:
      DISPUTE_TYPE_LABEL[String(dispute.type ?? "") as keyof typeof DISPUTE_TYPE_LABEL] ??
      "Pengajuan",
    status: String(dispute.status ?? ""),
    status_label:
      DISPUTE_STATUS_LABEL[String(dispute.status ?? "") as keyof typeof DISPUTE_STATUS_LABEL] ??
      String(dispute.status ?? ""),
  }))

  const reviewRows: AfterSalesRow[] = reviews.map((review) => ({
    id: String(review.id ?? ""),
    source: "review" as const,
    created_at: String(review.created_at ?? ""),
    order_display_id: isDefined(review.order_display_id)
      ? Number(review.order_display_id)
      : null,
    title: `Ulasan ${clampRating(review.rating) ?? "?"} bintang`,
    status: String(review.status ?? ""),
    status_label:
      review.status === "published"
        ? "Tampil"
        : review.status === "pending_review"
          ? "Menunggu Moderasi"
          : "Disembunyikan",
  }))

  const rows = [...disputeRows, ...reviewRows].sort((a, b) =>
    a.created_at < b.created_at ? 1 : -1
  )

  return {
    summary: {
      disputes: {
        total: disputes.length,
        by_status: disputesByStatus,
        by_type: disputesByType,
        open: openDisputes,
      },
      reviews: {
        ...reviewSummary,
        published_count: publishedReviews.length,
        pending_count: pendingCount,
        hidden_count: hiddenCount,
        low_rated_products: lowRatedProducts,
      },
    },
    rows,
  }
}

/* -------------------------------------------------------------------------- */
/* Route                                                                      */
/* -------------------------------------------------------------------------- */

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const type = (
    typeof req.query?.type === "string" ? req.query.type.trim() : "sales"
  ) as ReportType

  const from = parseDateParam(req.query?.from)
  const to = parseDateParam(req.query?.to)

  // Optional per-tab status filters. "all" (or an unknown value) means "no
  // filter", so the report behaves exactly as before when nothing is selected.
  const rawStatus =
    typeof req.query?.status === "string" ? req.query.status.trim() : ""
  const statusFilter: CustomerOrderStage | null = STAGE_KEYS.includes(
    rawStatus as CustomerOrderStage
  )
    ? (rawStatus as CustomerOrderStage)
    : null

  const rawStock =
    typeof req.query?.stock === "string" ? req.query.stock.trim() : ""
  const stockFilter: StockAvailability | null = STOCK_AVAILABILITY_VALUES.includes(
    rawStock as StockAvailability
  )
    ? (rawStock as StockAvailability)
    : null

  const response: {
    type: ReportType
    from: string | null
    to: string | null
    data: SalesReport | InventoryReport | AfterSalesReport
  } = {
    type,
    from,
    to,
    data: {} as SalesReport,
  }

  try {
    switch (type) {
      case "inventory":
        response.data = await buildInventoryReport(req.scope, stockFilter)
        break
      case "aftersales":
        response.data = await buildAfterSalesReport(req.scope, from, to)
        break
      case "sales":
      default:
        response.data = await buildSalesReport(req.scope, from, to, statusFilter)
        break
    }
  } catch (error) {
    return res.status(500).json({
      code: "report_build_failed",
      message: "Gagal membangun laporan. Silakan coba lagi.",
    })
  }

  return res.json(response)
}
