import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  StatusBadge,
  Table,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"

/**
 * Reports & Analytics — consolidated admin reporting for the Norda store.
 *
 * One page, three tabs:
 *   1. Sales & Orders   — revenue, AOV, per-status counts + transactions table
 *   2. Inventory & Stock — SKU stock levels, low / out of stock + inventory table
 *   3. After-Sales      — disputes + reviews summary + combined activity table
 *
 * Every tab shares a date-range filter (from / to) and an Export CSV button
 * that downloads the currently visible table.
 */

type ReportType = "sales" | "inventory" | "aftersales"

const REPORT_TABS: { value: ReportType; label: string }[] = [
  { value: "sales", label: "Sales & Orders" },
  { value: "inventory", label: "Inventory & Stock" },
  { value: "aftersales", label: "After-Sales & Reviews" },
]

/**
 * Order-stage filters for the "Sales & Orders" tab. `all` means "no filter".
 * Values mirror the backend `CustomerOrderStage` keys so the same choice applies
 * to the table, the KPI summary and the CSV export.
 */
const STATUS_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "Semua Status" },
  { value: "to_pay", label: "Menunggu Bayar" },
  { value: "processing", label: "Diproses" },
  { value: "shipped", label: "Dikirim" },
  { value: "completed", label: "Selesai" },
  { value: "canceled", label: "Dibatalkan" },
]

/**
 * Stock buckets for the "Inventory & Stock" tab. Single source of truth shared
 * with the backend thresholds: >100 aman, 20–100 cukup, 1–19 menipis, 0 habis.
 */
const STOCK_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "Semua Status Stok" },
  { value: "in_stock", label: "Stok Aman (> 100)" },
  { value: "sufficient_stock", label: "Stok Cukup (20–100)" },
  { value: "low_stock", label: "Stok Menipis (1–19)" },
  { value: "out_of_stock", label: "Stok Habis (0)" },
]

const ChartIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M3 3v18h18" />
    <path d="M7 15l4-4 4 3 5-6" />
  </svg>
)

export const config = defineRouteConfig({
  label: "Reports & Analytics",
  icon: ChartIcon,
  rank: 40,
})

/* -------------------------------------------------------------------------- */
/* Types (mirror the backend response)                                        */
/* -------------------------------------------------------------------------- */

type SalesSummary = {
  total_revenue: number
  order_count: number
  average_order_value: number
  paid_order_count: number
  status_counts: Record<string, number>
}

type SalesRow = {
  id: string
  display_id: number | null
  created_at: string
  customer_name: string
  customer_email: string | null
  stage: string
  status: string | null
  payment_status: string | null
  fulfillment_status: string | null
  items_count: number
  total: number
  currency_code: string
}

type InventorySummary = {
  total_skus: number
  ready_stock: number
  sufficient_stock: number
  low_stock: number
  out_of_stock: number
}

type InventoryRow = {
  variant_id: string
  sku: string | null
  variant_title: string
  product_id: string | null
  product_title: string
  product_status: string | null
  inventory_quantity: number
  availability: "in_stock" | "sufficient_stock" | "low_stock" | "out_of_stock"
}

type AfterSalesSummary = {
  disputes: {
    total: number
    by_status: Record<string, number>
    by_type: Record<string, number>
    open: number
  }
  reviews: {
    average_rating: number
    total_reviews: number
    distribution: Record<string, number>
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

type ReportResponse = {
  type: ReportType
  from: string | null
  to: string | null
  data: {
    summary: SalesSummary | InventorySummary | AfterSalesSummary
    rows: SalesRow[] | InventoryRow[] | AfterSalesRow[]
  }
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const fetchJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  })

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      (payload as { message?: string } | null)?.message ??
        "Permintaan ke server gagal."
    )
  }

  return payload as T
}

const formatCurrency = (value: number): string => {
  if (!Number.isFinite(value)) {
    return "Rp 0"
  }
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value)
}

const formatDate = (value?: string | null): string =>
  value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—"

const formatDateInput = (value: string | null): string => {
  if (!value) {
    return ""
  }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) {
    return ""
  }
  return date.toISOString().slice(0, 10)
}

const toIsoFromInput = (value: string): string | null => {
  if (!value) {
    return null
  }
  const date = new Date(`${value}T00:00:00`)
  return Number.isFinite(date.getTime()) ? date.toISOString() : null
}

/* -------------------------------------------------------------------------- */
/* CSV label maps (shared by the tables and the exporter)                     */
/* -------------------------------------------------------------------------- */

const STAGE_LABEL: Record<string, string> = {
  to_pay: "Menunggu Bayar",
  processing: "Diproses",
  shipped: "Dikirim",
  delivered: "Terkirim",
  completed: "Selesai",
  canceled: "Dibatalkan",
  refunded: "Dikembalikan",
}

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  not_paid: "Belum Dibayar",
  awaiting: "Menunggu Pembayaran",
  authorized: "Diotorisasi",
  partially_authorized: "Diotorisasi Sebagian",
  captured: "Dibayar",
  partially_captured: "Dibayar Sebagian",
  refunded: "Dikembalikan",
  partially_refunded: "Dikembalikan Sebagian",
  canceled: "Dibatalkan",
  requires_action: "Perlu Tindakan",
}

const FULFILLMENT_STATUS_LABEL: Record<string, string> = {
  not_fulfilled: "Belum Diproses",
  partially_fulfilled: "Diproses Sebagian",
  fulfilled: "Diproses",
  partially_shipped: "Dikirim Sebagian",
  shipped: "Dikirim",
  partially_delivered: "Terkirim Sebagian",
  delivered: "Terkirim",
  canceled: "Dibatalkan",
  returned: "Dikembalikan",
  partially_returned: "Dikembalikan Sebagian",
}

const AVAILABILITY_LABEL: Record<string, string> = {
  in_stock: "Aman",
  sufficient_stock: "Cukup",
  low_stock: "Menipis",
  out_of_stock: "Habis",
}

const SOURCE_LABEL: Record<string, string> = {
  dispute: "Pengajuan",
  review: "Ulasan",
}

const labelFor = (map: Record<string, string>, value: unknown): string => {
  if (value == null || value === "") {
    return ""
  }
  return map[String(value)] ?? String(value)
}

/** Compact, locale-neutral date: `YYYY-MM-DD HH:mm` (no `GMT+0700 (...)`). */
const formatDateTimeCompact = (value?: string | null): string => {
  if (!value) {
    return ""
  }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) {
    return ""
  }
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * Builds a CSV string safe for Excel / WPS Office.
 *
 * - Uses the semicolon delimiter and prepends a `sep=;` directive so both apps
 *   split every value into its own column (they default to `;` on id-ID locale).
 * - Prepends a UTF-8 BOM so non-ASCII (Indonesian) characters render correctly.
 * - Escapes every cell with double quotes (`"` → `""`) so semicolons, quotes and
 *   line breaks inside values never shift columns.
 */
const CSV_SEPARATOR = ";"

const buildCsv = (
  headers: string[],
  rows: (string | number | null)[][]
): string => {
  const escape = (cell: string | number | null): string => {
    const text = cell == null ? "" : String(cell)
    return `"${text.replace(/"/g, '""')}"`
  }

  const lines = [
    `sep=${CSV_SEPARATOR}`,
    headers.map(escape).join(CSV_SEPARATOR),
    ...rows.map((row) => row.map(escape).join(CSV_SEPARATOR)),
  ]

  return "\uFEFF" + lines.join("\r\n")
}

const downloadCsv = (filename: string, csv: string): void => {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/* -------------------------------------------------------------------------- */
/* Sub-components                                                             */
/* -------------------------------------------------------------------------- */

const KpiCard = ({
  label,
  value,
  hint,
}: {
  label: string
  value: string | number
  hint?: string
}) => (
  <div className="border-ui-border-base rounded-lg border p-4">
    <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text size="large" weight="plus" className="mt-1 block">
      {value}
    </Text>
    {hint ? (
      <Text size="xsmall" leading="compact" className="mt-0.5 text-ui-fg-subtle">
        {hint}
      </Text>
    ) : null}
  </div>
)

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

const ReportsPage = () => {
  const [activeTab, setActiveTab] = useState<ReportType>("sales")
  const [fromInput, setFromInput] = useState("")
  const [toInput, setToInput] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [stockFilter, setStockFilter] = useState("all")

  const fromIso = useMemo(() => toIsoFromInput(fromInput), [fromInput])
  const toIso = useMemo(() => {
    if (!toInput) {
      return null
    }
    const date = new Date(`${toInput}T23:59:59`)
    return Number.isFinite(date.getTime()) ? date.toISOString() : null
  }, [toInput])

  const queryParams = new URLSearchParams()
  queryParams.set("type", activeTab)
  if (fromIso) {
    queryParams.set("from", fromIso)
  }
  if (toIso) {
    queryParams.set("to", toIso)
  }
  // Only the active tab's status filter is sent, so the table, the summary
  // cards and the CSV export all share the exact same filtered payload.
  if (activeTab === "sales" && statusFilter !== "all") {
    queryParams.set("status", statusFilter)
  }
  if (activeTab === "inventory" && stockFilter !== "all") {
    queryParams.set("stock", stockFilter)
  }
  const queryString = queryParams.toString()

  const reportQuery = useQuery({
    queryKey: ["reports", queryString],
    queryFn: () => fetchJson<ReportResponse>(`/admin/reports?${queryString}`),
  })

  const data = reportQuery.data?.data
  const isLoading = reportQuery.isLoading
  const error = reportQuery.error as Error | null

  const clearFilters = () => {
    setFromInput("")
    setToInput("")
    setStatusFilter("all")
    setStockFilter("all")
  }

  const handleExport = () => {
    if (!data) {
      toast.error("Data laporan belum siap.")
      return
    }

    let filename = "laporan.csv"
    let headers: string[] = []
    let rows: (string | number | null)[][] = []

    if (activeTab === "sales") {
      const sales = data as { summary: SalesSummary; rows: SalesRow[] }
      filename =
        statusFilter !== "all"
          ? `laporan-penjualan-${statusFilter}.csv`
          : "laporan-penjualan.csv"
      headers = [
        "Order",
        "Tanggal",
        "Pelanggan",
        "Email",
        "Status",
        "Status Pembayaran",
        "Status Pengiriman",
        "Jumlah Item",
        "Total (IDR)",
      ]
      rows = sales.rows.map((row) => [
        row.display_id != null ? `#${row.display_id}` : row.id,
        formatDateTimeCompact(row.created_at),
        row.customer_name,
        row.customer_email,
        labelFor(STAGE_LABEL, row.stage),
        labelFor(PAYMENT_STATUS_LABEL, row.payment_status),
        labelFor(FULFILLMENT_STATUS_LABEL, row.fulfillment_status),
        row.items_count,
        row.total,
      ])
    } else if (activeTab === "inventory") {
      const inv = data as { summary: InventorySummary; rows: InventoryRow[] }
      filename =
        stockFilter !== "all"
          ? `laporan-stok-${stockFilter}.csv`
          : "laporan-stok.csv"
      headers = [
        "SKU",
        "Varian",
        "Produk",
        "Status Produk",
        "Stok",
        "Ketersediaan",
      ]
      rows = inv.rows.map((row) => [
        row.sku ?? "",
        row.variant_title,
        row.product_title,
        row.product_status ?? "",
        row.inventory_quantity,
        labelFor(AVAILABILITY_LABEL, row.availability),
      ])
    } else {
      const af = data as { summary: AfterSalesSummary; rows: AfterSalesRow[] }
      filename = "laporan-after-sales.csv"
      headers = [
        "Sumber",
        "Tanggal",
        "Order",
        "Detail",
        "Status",
      ]
      rows = af.rows.map((row) => [
        labelFor(SOURCE_LABEL, row.source),
        formatDateTimeCompact(row.created_at),
        row.order_display_id != null ? `#${row.order_display_id}` : "",
        row.title,
        row.status_label,
      ])
    }

    downloadCsv(filename, buildCsv(headers, rows))
    toast.success("CSV berhasil diunduh.")
  }

  /* ----- Render helpers per tab ----- */

  const renderSales = () => {
    const sales = data as { summary: SalesSummary; rows: SalesRow[] } | undefined
    if (!sales) {
      return null
    }
    const { summary, rows } = sales
    const stageColor = (stage: string): "green" | "orange" | "red" | "grey" | "blue" => {
      switch (stage) {
        case "completed":
          return "green"
        case "shipped":
          return "blue"
        case "processing":
          return "orange"
        case "to_pay":
          return "orange"
        case "canceled":
        case "refunded":
          return "red"
        default:
          return "grey"
      }
    }
    const stageLabel = (stage: string): string => labelFor(STAGE_LABEL, stage)

    return (
      <div className="flex flex-col gap-y-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiCard
            label="Total Pendapatan"
            value={formatCurrency(summary.total_revenue)}
            hint={`${summary.paid_order_count} pesanan terbayar`}
          />
          <KpiCard
            label="Jumlah Order"
            value={summary.order_count}
            hint="dalam rentang tanggal"
          />
          <KpiCard
            label="Rata-rata Order"
            value={formatCurrency(summary.average_order_value)}
            hint="AOV (hanya pesanan terbayar)"
          />
          <KpiCard
            label="Order Selesai"
            value={summary.status_counts["Selesai"] ?? 0}
            hint="dari total order"
          />
        </div>

        <div className="border-ui-border-base rounded-lg border p-4">
          <Text size="small" weight="plus">
            Rincian per Status
          </Text>
          <div className="mt-3 flex flex-wrap gap-3">
            {Object.entries(summary.status_counts).map(([label, count]) => (
              <div
                key={label}
                className="border-ui-border-base flex items-center gap-2 rounded-md border px-3 py-2"
              >
                <Text size="xsmall" className="text-ui-fg-subtle">
                  {label}
                </Text>
                <Badge color="grey">{count}</Badge>
              </div>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            Tidak ada pesanan dalam rentang tanggal ini.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Order</Table.HeaderCell>
                <Table.HeaderCell>Tanggal</Table.HeaderCell>
                <Table.HeaderCell>Pelanggan</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Item</Table.HeaderCell>
                <Table.HeaderCell>Total</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={row.id}>
                  <Table.Cell>
                    <Text size="small" weight="plus">
                      #{row.display_id ?? "—"}
                    </Text>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      {row.id}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall">{formatDate(row.created_at)}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">{row.customer_name}</Text>
                    {row.customer_email ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {row.customer_email}
                      </Text>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={stageColor(row.stage)}>
                      {stageLabel(row.stage)}
                    </StatusBadge>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">{row.items_count}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small" weight="plus">
                      {formatCurrency(row.total)}
                    </Text>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </div>
    )
  }

  const renderInventory = () => {
    const inv = data as
      | { summary: InventorySummary; rows: InventoryRow[] }
      | undefined
    if (!inv) {
      return null
    }
    const { summary, rows } = inv
    const availColor = (
      a: InventoryRow["availability"]
    ): "green" | "blue" | "orange" | "red" => {
      switch (a) {
        case "in_stock":
          return "green"
        case "sufficient_stock":
          return "blue"
        case "low_stock":
          return "orange"
        default:
          return "red"
      }
    }
    const availLabel = (a: InventoryRow["availability"]): string =>
      labelFor(AVAILABILITY_LABEL, a)

    return (
      <div className="flex flex-col gap-y-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          <KpiCard
            label="Total SKU / Varian"
            value={summary.total_skus}
            hint={stockFilter !== "all" ? "sesuai filter stok" : "seluruh katalog"}
          />
          <KpiCard
            label="Stok Aman"
            value={summary.ready_stock}
            hint="stok > 100"
          />
          <KpiCard
            label="Stok Cukup"
            value={summary.sufficient_stock}
            hint="stok 20–100"
          />
          <KpiCard
            label="Stok Menipis"
            value={summary.low_stock}
            hint="stok 1–19"
          />
          <KpiCard
            label="Stok Habis"
            value={summary.out_of_stock}
            hint="stok = 0"
          />
        </div>

        {rows.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            Tidak ada data varian produk.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Produk</Table.HeaderCell>
                <Table.HeaderCell>Varian / SKU</Table.HeaderCell>
                <Table.HeaderCell>Stok</Table.HeaderCell>
                <Table.HeaderCell>Ketersediaan</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={row.variant_id}>
                  <Table.Cell>
                    <Text size="small" weight="plus">
                      {row.product_title}
                    </Text>
                    {row.product_status ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        status: {row.product_status}
                      </Text>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">{row.variant_title}</Text>
                    {row.sku ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {row.sku}
                      </Text>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small" weight="plus">
                      {row.inventory_quantity}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={availColor(row.availability)}>
                      {availLabel(row.availability)}
                    </StatusBadge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </div>
    )
  }

  const renderAfterSales = () => {
    const af = data as
      | { summary: AfterSalesSummary; rows: AfterSalesRow[] }
      | undefined
    if (!af) {
      return null
    }
    const { summary, rows } = af

    return (
      <div className="flex flex-col gap-y-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiCard
            label="Total Pengajuan"
            value={summary.disputes.total}
            hint={`${summary.disputes.open} masih terbuka`}
          />
          <KpiCard
            label="Total Ulasan"
            value={summary.reviews.total_reviews}
            hint={`${summary.reviews.published_count} tampil`}
          />
          <KpiCard
            label="Rata-rata Rating"
            value={summary.reviews.total_reviews > 0 ? `${summary.reviews.average_rating} / 5` : "—"}
          />
          <KpiCard
            label="Ulasan Menunggu"
            value={summary.reviews.pending_count}
            hint="perlu moderasi"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="border-ui-border-base rounded-lg border p-4">
            <Text size="small" weight="plus">
              Pengajuan per Status
            </Text>
            <div className="mt-3 flex flex-col gap-y-2">
              {Object.entries(summary.disputes.by_status).length === 0 ? (
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Tidak ada pengajuan.
                </Text>
              ) : (
                Object.entries(summary.disputes.by_status).map(
                  ([status, count]) => (
                    <div
                      key={status}
                      className="flex items-center justify-between"
                    >
                      <Text size="xsmall">{status}</Text>
                      <Badge color="grey">{count}</Badge>
                    </div>
                  )
                )
              )}
            </div>
          </div>

          <div className="border-ui-border-base rounded-lg border p-4">
            <Text size="small" weight="plus">
              Produk dengan Rating Terendah
            </Text>
            <div className="mt-3 flex flex-col gap-y-2">
              {summary.reviews.low_rated_products.length === 0 ? (
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Belum ada ulasan terpublikasi.
                </Text>
              ) : (
                summary.reviews.low_rated_products.slice(0, 8).map((p) => (
                  <div
                    key={p.product_id}
                    className="flex items-center justify-between"
                  >
                    <Text size="xsmall" className="truncate">
                      {p.product_id}
                    </Text>
                    <Badge color={p.average_rating <= 2 ? "red" : "orange"}>
                      {p.average_rating} ★ ({p.review_count})
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            Tidak ada aktivitas after-sales dalam rentang tanggal ini.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Sumber</Table.HeaderCell>
                <Table.HeaderCell>Tanggal</Table.HeaderCell>
                <Table.HeaderCell>Order</Table.HeaderCell>
                <Table.HeaderCell>Detail</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={`${row.source}-${row.id}`}>
                  <Table.Cell>
                    <Badge color={row.source === "dispute" ? "orange" : "blue"}>
                      {row.source === "dispute" ? "Pengajuan" : "Ulasan"}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall">{formatDate(row.created_at)}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">
                      {row.order_display_id ? `#${row.order_display_id}` : "—"}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">{row.title}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall">{row.status_label}</Text>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </div>
    )
  }

  const renderActiveTab = () => {
    if (activeTab === "sales") return renderSales()
    if (activeTab === "inventory") return renderInventory()
    return renderAfterSales()
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Reports &amp; Analytics</Heading>
        <Text className="mt-1" size="small" leading="compact">
          Laporan penjualan, stok, dan after-sales terpusat untuk toko Norda.
        </Text>
      </div>

      {/* Tabs + filters */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
        <div className="flex items-center gap-1 rounded-lg bg-ui-bg-subtle p-1">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === tab.value
                  ? "bg-ui-bg-base text-ui-fg-base shadow-sm"
                  : "text-ui-fg-subtle hover:text-ui-fg-base"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-end gap-x-3 gap-y-2">
          {activeTab === "sales" ? (
            <div className="flex flex-col gap-y-1">
              <Label size="xsmall" weight="plus">
                Status Pesanan
              </Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <Select.Trigger className="w-[190px]">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {STATUS_FILTER_OPTIONS.map((option) => (
                    <Select.Item key={option.value} value={option.value}>
                      {option.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          ) : null}
          {activeTab === "inventory" ? (
            <div className="flex flex-col gap-y-1">
              <Label size="xsmall" weight="plus">
                Status Stok
              </Label>
              <Select value={stockFilter} onValueChange={setStockFilter}>
                <Select.Trigger className="w-[190px]">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {STOCK_FILTER_OPTIONS.map((option) => (
                    <Select.Item key={option.value} value={option.value}>
                      {option.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          ) : null}
          <div className="flex flex-col gap-y-1">
            <Label size="xsmall" weight="plus">
              Dari
            </Label>
            <Input
              type="date"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
              className="w-[150px]"
            />
          </div>
          <div className="flex flex-col gap-y-1">
            <Label size="xsmall" weight="plus">
              Sampai
            </Label>
            <Input
              type="date"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              className="w-[150px]"
            />
          </div>
          <Button size="small" variant="secondary" onClick={clearFilters}>
            Reset
          </Button>
          <Button
            size="small"
            variant="primary"
            onClick={handleExport}
            disabled={isLoading || !data}
          >
            Export CSV
          </Button>
        </div>
      </div>

      <div className="px-6 py-4">
        {isLoading ? (
          <Text size="small">Memuat laporan…</Text>
        ) : error ? (
          <Text size="small" className="text-ui-fg-subtle">
            Gagal memuat laporan: {error.message}
          </Text>
        ) : (
          renderActiveTab()
        )}
      </div>

      <Toaster />
    </Container>
  )
}

export default ReportsPage
