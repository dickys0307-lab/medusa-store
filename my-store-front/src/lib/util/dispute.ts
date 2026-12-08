import { HttpTypes } from "@medusajs/types"

import {
  getCustomerOrderStatus,
  isCodOrder,
  type CustomerOrderStatus,
} from "./order-status"

/**
 * Presentation + business helpers for the customer-facing dispute panel
 * (retur / refund / komplain / kendala COD).
 *
 * The authoritative rules live server-side (Medusa `modules/dispute/helpers`).
 * This module only mirrors the labels, evidence limits and the eligibility
 * check so the form can guide the customer before the request is sent — the
 * backend always re-validates.
 */

export type DisputeType = "return" | "refund" | "complaint" | "cod_dispute"

export type DisputeStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "item_returning"
  | "received"
  | "refund_recorded"
  | "resolved"

export type DisputeResolution = "return_item" | "refund"

export type RefundMethod =
  | "bank_transfer"
  | "ewallet"
  | "gateway"
  | "cash_on_delivery"
  | "other"

export type DisputeItem = {
  order_line_item_id: string | null
  title: string
  variant_title: string | null
  quantity: number
  unit_price: number
  total: number
}

export type DisputeEvidence = {
  url: string
  filename?: string | null
  mime_type?: string | null
  kind?: "image" | "video" | null
  size?: number | null
}

export type OrderDispute = {
  id: string
  order_id: string
  customer_id: string | null
  order_display_id: number | null
  currency_code: string
  type: DisputeType
  status: DisputeStatus
  resolution: DisputeResolution | null
  reason_code: string | null
  reason_detail: string | null
  items: DisputeItem[] | null
  evidence: DisputeEvidence[] | null
  is_cod: boolean
  order_total: number | null
  refundable_amount: number | null
  refund_amount: number | null
  refund_method: string | null
  refund_reference: string | null
  refund_note: string | null
  refund_status: string | null
  admin_note: string | null
  rejection_reason: string | null
  reviewed_at: string | null
  resolved_at: string | null
  created_at: string
  updated_at: string
}

/* -------------------------------------------------------------------------- */
/* Labels                                                                     */
/* -------------------------------------------------------------------------- */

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

export const DISPUTE_RESOLUTION_LABEL: Record<DisputeResolution, string> = {
  return_item: "Pengembalian Barang",
  refund: "Pengembalian Dana (Refund)",
}

/** Human label used when the raw refund method string is unknown. */
export const getRefundMethodLabel = (method?: string | null): string => {
  if (!method) {
    return "—"
  }
  return (
    REFUND_METHOD_LABEL[method as RefundMethod] ?? method.replace(/_/g, " ")
  )
}

/* -------------------------------------------------------------------------- */
/* Status tone (soft pill)                                                    */
/* -------------------------------------------------------------------------- */

export type DisputeStatusTone = "amber" | "indigo" | "violet" | "emerald" | "rose" | "neutral"

export const DISPUTE_STATUS_TONE: Record<DisputeStatus, DisputeStatusTone> = {
  submitted: "amber",
  under_review: "indigo",
  approved: "violet",
  rejected: "rose",
  item_returning: "indigo",
  received: "violet",
  refund_recorded: "emerald",
  resolved: "emerald",
}

/** Tailwind classes for the soft status pill. */
export const DISPUTE_STATUS_BADGE_CLASS: Record<DisputeStatusTone, string> = {
  amber: "bg-[#FEF3C7] text-[#92400E]",
  indigo: "bg-[#E0E7FF] text-[#3730A3]",
  violet: "bg-[#EDE9FE] text-[#5B21B6]",
  emerald: "bg-[#DCFCE7] text-[#166534]",
  rose: "bg-[#FEE2E2] text-[#991B1B]",
  neutral: "bg-[#F1F5F9] text-[#475569]",
}

export const DISPUTE_STATUS_DOT_CLASS: Record<DisputeStatusTone, string> = {
  amber: "bg-[#D97706]",
  indigo: "bg-[#4F46E5]",
  violet: "bg-[#7C3AED]",
  emerald: "bg-[#16A34A]",
  rose: "bg-[#DC2626]",
  neutral: "bg-[#64748B]",
}

export const getDisputeStatusBadgeClass = (status: DisputeStatus): string =>
  DISPUTE_STATUS_BADGE_CLASS[DISPUTE_STATUS_TONE[status] ?? "neutral"]

export const getDisputeStatusDotClass = (status: DisputeStatus): string =>
  DISPUTE_STATUS_DOT_CLASS[DISPUTE_STATUS_TONE[status] ?? "neutral"]

export const isDisputeTerminal = (status: DisputeStatus): boolean =>
  status === "rejected" || status === "resolved"

/** Statuses that still occupy an "open" slot (blocks a duplicate request). */
export const ACTIVE_DISPUTE_STATUSES: DisputeStatus[] = [
  "submitted",
  "under_review",
  "approved",
  "item_returning",
  "received",
]

export const isDisputeActive = (status: DisputeStatus): boolean =>
  ACTIVE_DISPUTE_STATUSES.includes(status)

/* -------------------------------------------------------------------------- */
/* Evidence limits (mirror of the backend module/evidence.ts)                 */
/* -------------------------------------------------------------------------- */

export const EVIDENCE_MAX_MB = 8
export const EVIDENCE_MAX_FILES = 6
export const EVIDENCE_MAX_BYTES = EVIDENCE_MAX_MB * 1024 * 1024

export const EVIDENCE_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]
export const EVIDENCE_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
]
export const EVIDENCE_ACCEPT = [
  ...EVIDENCE_IMAGE_TYPES,
  ...EVIDENCE_VIDEO_TYPES,
].join(",")

export const getEvidenceKind = (
  mimeType?: string | null
): "image" | "video" | null => {
  if (!mimeType) {
    return null
  }
  if (mimeType.startsWith("image/")) {
    return "image"
  }
  if (mimeType.startsWith("video/")) {
    return "video"
  }
  return null
}

/* -------------------------------------------------------------------------- */
/* Reason options                                                             */
/* -------------------------------------------------------------------------- */

export type DisputeReasonOption = { code: string; label: string }

export const DISPUTE_REASON_OPTIONS: Record<DisputeType, DisputeReasonOption[]> = {
  return: [
    { code: "damaged", label: "Barang rusak / pecah" },
    { code: "wrong_item", label: "Barang tidak sesuai pesanan" },
    { code: "incomplete", label: "Barang kurang / tidak lengkap" },
    { code: "expired", label: "Produk kedaluwarsa" },
    { code: "not_as_described", label: "Tidak sesuai deskripsi" },
    { code: "other", label: "Lainnya" },
  ],
  refund: [
    { code: "not_received", label: "Barang tidak diterima" },
    { code: "partial_missing", label: "Sebagian barang tidak diterima" },
    { code: "late_delivery", label: "Pengiriman terlambat" },
    { code: "double_charge", label: "Terkena biaya ganda" },
    { code: "other", label: "Lainnya" },
  ],
  complaint: [
    { code: "damaged", label: "Barang rusak / pecah" },
    { code: "wrong_item", label: "Barang tidak sesuai pesanan" },
    { code: "quality", label: "Kualitas produk kurang baik" },
    { code: "late_delivery", label: "Pengiriman terlambat" },
    { code: "courier_issue", label: "Kendala dengan kurir" },
    { code: "other", label: "Lainnya" },
  ],
  cod_dispute: [
    { code: "refused_on_delivery", label: "Paket ditolak saat COD" },
    { code: "failed_payment", label: "Gagal bayar di tempat" },
    { code: "returned_package", label: "Paket dikembalikan kurir" },
    { code: "wrong_amount", label: "Nominal COD tidak sesuai" },
    { code: "not_received", label: "Paket COD tidak diterima" },
    { code: "other", label: "Lainnya" },
  ],
}

export const getDisputeReasonLabel = (
  type: DisputeType,
  code?: string | null
): string | null => {
  if (!code) {
    return null
  }
  const match = (DISPUTE_REASON_OPTIONS[type] ?? []).find(
    (option) => option.code === code
  )
  return match?.label ?? code.replace(/_/g, " ")
}

/* -------------------------------------------------------------------------- */
/* Submission eligibility (client-side preview only)                          */
/* -------------------------------------------------------------------------- */

export type DisputeTypeOption = {
  value: DisputeType
  label: string
  description: string
}

const REGULAR_TYPE_OPTIONS: DisputeTypeOption[] = [
  {
    value: "return",
    label: "Retur Barang",
    description: "Kembalikan barang dan pilih pengembalian dana atau penukaran.",
  },
  {
    value: "refund",
    label: "Pengajuan Refund",
    description: "Ajukan pengembalian dana tanpa mengirim barang kembali.",
  },
  {
    value: "complaint",
    label: "Komplain",
    description: "Laporkan masalah produk atau pengiriman tanpa retur.",
  },
]

const COD_TYPE_OPTION: DisputeTypeOption = {
  value: "cod_dispute",
  label: "Kendala COD",
  description: "Gagal bayar di tempat, paket ditolak, atau paket COD dikembalikan.",
}

/**
 * Types available for an order: a COD order also gets the COD-specific option;
 * a non-COD order's COD option is never offered.
 */
export const getDisputeTypeOptions = (
  order: HttpTypes.StoreOrder
): DisputeTypeOption[] => {
  const options = [...REGULAR_TYPE_OPTIONS]
  if (isCodOrder(order)) {
    options.push(COD_TYPE_OPTION)
  }
  return options
}

export const isCodBlockedStage = (
  status: CustomerOrderStatus
): boolean => status !== "shipped" && status !== "canceled"

export type DisputeEligibility = {
  eligible: boolean
  reason: string
}

/**
 * Client-side preview of whether *any* dispute may be filed. The backend still
 * enforces per-type rules; this only decides whether to show the CTA.
 */
export const getDisputeEligibility = (
  order: HttpTypes.StoreOrder
): DisputeEligibility => {
  const status = getCustomerOrderStatus(order)

  if (status === "refunded") {
    return {
      eligible: false,
      reason: "Pesanan ini sudah dalam proses pengembalian dana.",
    }
  }

  if (status === "shipped" || status === "completed") {
    return { eligible: true, reason: "" }
  }

  if (status === "canceled" && isCodOrder(order)) {
    return { eligible: true, reason: "" }
  }

  if (status === "canceled") {
    return {
      eligible: false,
      reason: "Pesanan dibatalkan sehingga tidak dapat diajukan retur/refund.",
    }
  }

  return {
    eligible: false,
    reason:
      "Retur, refund, atau komplain dapat diajukan setelah pesanan dikirim atau selesai.",
  }
}

/* -------------------------------------------------------------------------- */
/* Formatting                                                                 */
/* -------------------------------------------------------------------------- */

export const formatDisputeDate = (value?: string | Date | null): string => {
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

/** Total quantity requested across all selected lines. */
export const getDisputeItemCount = (dispute: OrderDispute): number =>
  (dispute.items ?? []).reduce((acc, item) => acc + (item.quantity ?? 0), 0)
