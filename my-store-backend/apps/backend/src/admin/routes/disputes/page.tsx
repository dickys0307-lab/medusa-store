import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  FocusModal,
  Heading,
  Input,
  Label,
  Select,
  StatusBadge,
  Table,
  Text,
  Textarea,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"

/**
 * Admin panel for customer disputes (retur / refund / komplain / COD).
 *
 * Lists every dispute with status / type / COD filters, opens a review modal
 * with the full context (items, reason, evidence, order stage) and lets the
 * admin approve, reject, advance the return flow and record the refund — with
 * an explicit COD path that never pretends online funds were captured.
 */

type DisputeType = "return" | "refund" | "complaint" | "cod_dispute"
type DisputeStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "item_returning"
  | "received"
  | "refund_recorded"
  | "resolved"
type RefundMethod =
  | "bank_transfer"
  | "ewallet"
  | "gateway"
  | "cash_on_delivery"
  | "other"

type DisputeItem = {
  order_line_item_id: string | null
  title: string
  variant_title: string | null
  quantity: number
  unit_price: number
  total: number
}

type DisputeEvidence = {
  url: string
  filename?: string | null
  mime_type?: string | null
  kind?: "image" | "video" | null
}

type OrderDispute = {
  id: string
  order_id: string
  customer_id: string | null
  order_display_id: number | null
  currency_code: string
  type: DisputeType
  status: DisputeStatus
  resolution: "return_item" | "refund" | null
  reason_code: string | null
  reason_detail: string | null
  items: DisputeItem[] | null
  evidence: DisputeEvidence[] | null
  is_cod: boolean
  order_total: number | null
  refundable_amount: number | null
  refund_amount: number | null
  refund_method: string | null
  refund_bank_name: string | null
  refund_account_number: string | null
  refund_account_holder: string | null
  refund_reference: string | null
  refund_note: string | null
  refund_status: string | null
  admin_note: string | null
  rejection_reason: string | null
  reviewed_at: string | null
  resolved_at: string | null
  created_at: string
}

type OrderSummary = {
  id: string
  display_id: number | null
  status: string | null
  stage: string | null
  is_cod: boolean
  currency_code: string | null
  total: number | null
}

type DisputeDetail = {
  dispute: OrderDispute
  order: OrderSummary | null
  /** Customer's saved refund bank account (auto-fill source for record_refund). */
  refund_account: RefundAccount | null
  has_refund_account: boolean
}

type RefundAccount = {
  bank_name: string | null
  account_number: string | null
  account_holder: string | null
}

type ReviewAction =
  | "start_review"
  | "approve"
  | "reject"
  | "mark_returning"
  | "mark_received"
  | "record_refund"
  | "resolve"

const DISPUTE_TYPE_LABEL: Record<DisputeType, string> = {
  return: "Retur Barang",
  refund: "Pengajuan Refund",
  complaint: "Komplain",
  cod_dispute: "Kendala COD",
}

const DISPUTE_STATUS_LABEL: Record<DisputeStatus, string> = {
  submitted: "Diajukan",
  under_review: "Sedang Ditinjau",
  approved: "Disetujui",
  rejected: "Ditolak",
  item_returning: "Barang Dikirim Balik",
  received: "Barang Diterima",
  refund_recorded: "Refund Tercatat",
  resolved: "Selesai",
}

const STATUS_COLOR: Record<
  DisputeStatus,
  "green" | "red" | "orange" | "blue" | "grey" | "purple"
> = {
  submitted: "orange",
  under_review: "blue",
  approved: "purple",
  rejected: "red",
  item_returning: "blue",
  received: "purple",
  refund_recorded: "green",
  resolved: "green",
}

// Labels keep every method so legacy records stay readable. New refunds are
// always settled by manual bank transfer, so no method picker is shown.
const REFUND_METHOD_LABEL: Record<RefundMethod, string> = {
  bank_transfer: "Transfer Bank",
  ewallet: "E-Wallet",
  gateway: "Payment Gateway",
  cash_on_delivery: "Tunai (COD)",
  other: "Lainnya",
}

const RESOLUTION_LABEL: Record<string, string> = {
  return_item: "Pengembalian Barang",
  refund: "Pengembalian Dana (Refund)",
}

const ACTION_LABEL: Record<ReviewAction, string> = {
  start_review: "Mulai Tinjau",
  approve: "Setujui",
  reject: "Tolak",
  mark_returning: "Tandai Barang Dikirim Balik",
  mark_received: "Tandai Barang Diterima",
  record_refund: "Catat Refund",
  resolve: "Selesaikan",
}

const ACTIONS_BY_STATUS: Record<DisputeStatus, ReviewAction[]> = {
  submitted: ["start_review", "approve", "reject"],
  under_review: ["approve", "reject"],
  approved: ["mark_returning", "record_refund", "resolve"],
  rejected: [],
  item_returning: ["mark_received", "resolve"],
  received: ["record_refund", "resolve"],
  refund_recorded: ["resolve"],
  resolved: [],
}

const ShieldIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
)

export const config = defineRouteConfig({
  label: "Disputes & Refunds",
  icon: ShieldIcon,
  rank: 37,
})

const BACKEND_URL =
  typeof window !== "undefined" ? window.location.origin : ""

const formatAmount = (amount: number, currencyCode?: string | null) => {
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: (currencyCode || "idr").toUpperCase(),
      maximumFractionDigits: 0,
    }).format(amount || 0)
  } catch {
    return `${currencyCode || "IDR"} ${Math.round(amount || 0)}`
  }
}

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—"

const resolveEvidenceUrl = (url: string) => {
  if (!url) {
    return url
  }
  if (/^https?:\/\//i.test(url)) {
    return url
  }
  return `${BACKEND_URL}${url.startsWith("/") ? "" : "/"}${url}`
}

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

const DisputesPage = () => {
  const queryClient = useQueryClient()

  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [codFilter, setCodFilter] = useState<string>("all")

  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [action, setAction] = useState<ReviewAction | null>(null)
  const [adminNote, setAdminNote] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [refundAmount, setRefundAmount] = useState("")
  const [refundBankName, setRefundBankName] = useState("")
  const [refundAccountNumber, setRefundAccountNumber] = useState("")
  const [refundAccountHolder, setRefundAccountHolder] = useState("")
  const [refundNote, setRefundNote] = useState("")

  const queryParams = new URLSearchParams()
  if (statusFilter !== "all") queryParams.set("status", statusFilter)
  if (typeFilter !== "all") queryParams.set("type", typeFilter)
  if (codFilter !== "all") queryParams.set("cod", codFilter)
  queryParams.set("limit", "200")
  const listQueryString = queryParams.toString()

  const listQuery = useQuery({
    queryKey: ["disputes", listQueryString],
    queryFn: () =>
      fetchJson<{ disputes: OrderDispute[]; count: number }>(
        `/admin/disputes?${listQueryString}`
      ),
  })

  const detailQuery = useQuery({
    queryKey: ["dispute", selectedId],
    enabled: Boolean(selectedId),
    queryFn: () =>
      fetchJson<DisputeDetail>(`/admin/disputes/${selectedId}`),
  })

  const disputes = listQuery.data?.disputes ?? []
  const detail = detailQuery.data
  const dispute = detail?.dispute

  const resetForm = () => {
    setAction(null)
    setAdminNote("")
    setRejectionReason("")
    setRefundAmount("")
    setRefundBankName("")
    setRefundAccountNumber("")
    setRefundAccountHolder("")
    setRefundNote("")
  }

  const closeModal = () => {
    setSelectedId(null)
    resetForm()
  }

  // Auto-fill the bank account fields from the customer's saved refund account
  // when the admin opens the "Catat Refund" form. Only fills empty fields so a
  // manual edit is never overwritten on re-render.
  const refundAccount = detail?.refund_account ?? null
  useEffect(() => {
    if (action !== "record_refund" || !refundAccount) {
      return
    }
    setRefundBankName((current) => current || refundAccount.bank_name || "")
    setRefundAccountNumber(
      (current) => current || refundAccount.account_number || ""
    )
    setRefundAccountHolder(
      (current) => current || refundAccount.account_holder || ""
    )
  }, [action, refundAccount])

  const reviewMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      fetchJson<{ dispute: OrderDispute }>(
        `/admin/disputes/${selectedId}/review`,
        { method: "PATCH", body: JSON.stringify(payload) }
      ),
    onSuccess: () => {
      toast.success("Pengajuan berhasil diperbarui.")
      queryClient.invalidateQueries({ queryKey: ["disputes"] })
      queryClient.invalidateQueries({ queryKey: ["dispute", selectedId] })
      resetForm()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const handleConfirm = () => {
    if (!action) {
      return
    }

    const payload: Record<string, unknown> = { action }

    if (adminNote.trim()) {
      payload.admin_note = adminNote.trim()
    }

    if (action === "reject") {
      if (!rejectionReason.trim()) {
        toast.error("Alasan penolakan wajib diisi.")
        return
      }
      payload.rejection_reason = rejectionReason.trim()
    }

    if (action === "record_refund") {
      const amount = Number(refundAmount)
      if (!Number.isFinite(amount) || amount <= 0) {
        toast.error("Nominal refund wajib diisi dan lebih besar dari 0.")
        return
      }
      const ceiling =
        (dispute?.refundable_amount ?? dispute?.order_total ?? 0) || 0
      if (ceiling > 0 && amount > ceiling) {
        toast.error(
          `Nominal refund tidak boleh melebihi ${formatAmount(
            ceiling,
            dispute?.currency_code
          )}.`
        )
        return
      }
      payload.refund_amount = amount
      // Refunds are always settled by manual bank transfer now that the
      // destination account is captured above, so the method is fixed.
      payload.refund_method = "bank_transfer"
      if (refundBankName.trim()) {
        payload.refund_bank_name = refundBankName.trim()
      }
      if (refundAccountNumber.trim()) {
        payload.refund_account_number = refundAccountNumber.trim()
      }
      if (refundAccountHolder.trim()) {
        payload.refund_account_holder = refundAccountHolder.trim()
      }
      if (refundNote.trim()) {
        payload.refund_note = refundNote.trim()
      }
    }

    reviewMutation.mutate(payload)
  }

  const availableActions = dispute ? ACTIONS_BY_STATUS[dispute.status] ?? [] : []
  const isCodDispute = Boolean(dispute?.is_cod)
  const refundingAsCod = action === "record_refund" && isCodDispute

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Disputes &amp; Refunds</Heading>
        <Text className="mt-1" size="small" leading="compact">
          Tinjau pengajuan retur, refund, komplain, dan kendala COD dari
          pelanggan. Setujui/tolak, catat refund, dan proses pengembalian barang.
        </Text>
      </div>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Label size="xsmall" weight="plus">
            Status
          </Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <Select.Trigger className="w-[190px]">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">Semua Status</Select.Item>
              {(
                Object.keys(DISPUTE_STATUS_LABEL) as DisputeStatus[]
              ).map((status) => (
                <Select.Item key={status} value={status}>
                  {DISPUTE_STATUS_LABEL[status]}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>

        <div className="flex flex-col gap-y-1">
          <Label size="xsmall" weight="plus">
            Jenis
          </Label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <Select.Trigger className="w-[190px]">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">Semua Jenis</Select.Item>
              {(Object.keys(DISPUTE_TYPE_LABEL) as DisputeType[]).map((type) => (
                <Select.Item key={type} value={type}>
                  {DISPUTE_TYPE_LABEL[type]}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>

        <div className="flex flex-col gap-y-1">
          <Label size="xsmall" weight="plus">
            Metode
          </Label>
          <Select value={codFilter} onValueChange={setCodFilter}>
            <Select.Trigger className="w-[160px]">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">Semua</Select.Item>
              <Select.Item value="true">Kasus COD</Select.Item>
              <Select.Item value="false">Non-COD</Select.Item>
            </Select.Content>
          </Select>
        </div>

        <Text size="small" leading="compact" className="ml-auto text-ui-fg-subtle">
          Total: <span className="font-semibold">{disputes.length}</span>
        </Text>
      </div>

      <div className="px-6 py-4">
        {listQuery.isLoading ? (
          <Text size="small">Memuat pengajuan…</Text>
        ) : disputes.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            Belum ada pengajuan yang cocok dengan filter ini.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Pesanan</Table.HeaderCell>
                <Table.HeaderCell>Jenis</Table.HeaderCell>
                <Table.HeaderCell>Alasan</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Refund</Table.HeaderCell>
                <Table.HeaderCell>Diajukan</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {disputes.map((item) => (
                <Table.Row key={item.id}>
                  <Table.Cell>
                    <Text size="small" leading="compact" weight="plus">
                      #{item.order_display_id ?? "—"}
                    </Text>
                    <Text
                      size="xsmall"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      {item.id}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge size="2xsmall" color="grey">
                        {DISPUTE_TYPE_LABEL[item.type]}
                      </Badge>
                      {item.is_cod && (
                        <Badge size="2xsmall" color="orange">
                          COD
                        </Badge>
                      )}
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small" leading="compact">
                      {item.reason_detail
                        ? item.reason_detail.length > 60
                          ? `${item.reason_detail.slice(0, 60)}…`
                          : item.reason_detail
                        : "—"}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={STATUS_COLOR[item.status]}>
                      {DISPUTE_STATUS_LABEL[item.status]}
                    </StatusBadge>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small" leading="compact">
                      {typeof item.refund_amount === "number" &&
                      item.refund_amount > 0
                        ? formatAmount(item.refund_amount, item.currency_code)
                        : "—"}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall" leading="compact">
                      {formatDate(item.created_at)}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => setSelectedId(item.id)}
                    >
                      Tinjau
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </div>

      <FocusModal
        open={Boolean(selectedId)}
        onOpenChange={(open) => (!open ? closeModal() : undefined)}
      >
        <FocusModal.Content>
          <div className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>
                Tinjau Pengajuan
                {dispute ? ` · ${DISPUTE_TYPE_LABEL[dispute.type]}` : ""}
              </Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-6 overflow-auto">
              {detailQuery.isLoading || !dispute ? (
                <Text size="small">Memuat detail pengajuan…</Text>
              ) : (
                <>
                  {/* Summary */}
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge color={STATUS_COLOR[dispute.status]}>
                      {DISPUTE_STATUS_LABEL[dispute.status]}
                    </StatusBadge>
                    <Badge size="2xsmall" color="grey">
                      {DISPUTE_TYPE_LABEL[dispute.type]}
                    </Badge>
                    {dispute.is_cod && (
                      <Badge size="2xsmall" color="orange">
                        Pesanan COD
                      </Badge>
                    )}
                    {dispute.resolution && (
                      <Badge size="2xsmall" color="blue">
                        {RESOLUTION_LABEL[dispute.resolution] ?? dispute.resolution}
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Pesanan
                      </Text>
                      <Text size="small" weight="plus">
                        #{dispute.order_display_id ?? "—"}
                      </Text>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {dispute.order_id}
                      </Text>
                    </div>
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Tahap Pesanan
                      </Text>
                      <Text size="small" weight="plus">
                        {detail?.order?.stage ?? "—"}
                        {detail?.order?.is_cod ? " · COD" : ""}
                      </Text>
                    </div>
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Nilai dapat dikembalikan
                      </Text>
                      <Text size="small" weight="plus">
                        {formatAmount(
                          dispute.refundable_amount ??
                            dispute.order_total ??
                            0,
                          dispute.currency_code
                        )}
                      </Text>
                    </div>
                    <div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Diajukan
                      </Text>
                      <Text size="small" weight="plus">
                        {formatDate(dispute.created_at)}
                      </Text>
                    </div>
                  </div>

                  {/* Reason */}
                  <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      Alasan pengajuan
                    </Text>
                    <Text size="small" className="mt-1">
                      {dispute.reason_detail || "—"}
                    </Text>
                    {dispute.reason_code && (
                      <Text size="xsmall" className="text-ui-fg-subtle mt-1">
                        Kode: {dispute.reason_code}
                      </Text>
                    )}
                  </div>

                  {/* Items */}
                  <div>
                    <Text size="small" weight="plus" className="mb-2">
                      Item diajukan
                    </Text>
                    <Table>
                      <Table.Header>
                        <Table.Row>
                          <Table.HeaderCell>Produk</Table.HeaderCell>
                          <Table.HeaderCell>Jumlah</Table.HeaderCell>
                          <Table.HeaderCell>Subtotal</Table.HeaderCell>
                        </Table.Row>
                      </Table.Header>
                      <Table.Body>
                        {(dispute.items ?? []).map((line, index) => (
                          <Table.Row key={`${line.order_line_item_id}-${index}`}>
                            <Table.Cell>
                              <Text size="small" leading="compact">
                                {line.title}
                              </Text>
                              {line.variant_title && (
                                <Text
                                  size="xsmall"
                                  leading="compact"
                                  className="text-ui-fg-subtle"
                                >
                                  {line.variant_title}
                                </Text>
                              )}
                            </Table.Cell>
                            <Table.Cell>
                              <Text size="small">{line.quantity}</Text>
                            </Table.Cell>
                            <Table.Cell>
                              <Text size="small">
                                {formatAmount(line.total, dispute.currency_code)}
                              </Text>
                            </Table.Cell>
                          </Table.Row>
                        ))}
                        {(dispute.items ?? []).length === 0 && (
                          <Table.Row>
                            <Table.Cell>
                              <Text size="small" className="text-ui-fg-subtle">
                                Seluruh pesanan
                              </Text>
                            </Table.Cell>
                            <Table.Cell />
                            <Table.Cell />
                          </Table.Row>
                        )}
                      </Table.Body>
                    </Table>
                  </div>

                  {/* Evidence */}
                  <div>
                    <Text size="small" weight="plus" className="mb-2">
                      Bukti
                    </Text>
                    {(dispute.evidence ?? []).length === 0 ? (
                      <Text size="small" className="text-ui-fg-subtle">
                        Tidak ada bukti dilampirkan.
                      </Text>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        {(dispute.evidence ?? []).map((entry, index) => {
                          const url = resolveEvidenceUrl(entry.url)
                          const isVideo =
                            entry.kind === "video" ||
                            /\.(mp4|mov|webm)$/i.test(entry.url)
                          return (
                            <a
                              key={`${entry.url}-${index}`}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="bg-ui-bg-subtle border-ui-border-base flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border"
                            >
                              {isVideo ? (
                                <Text size="xsmall" className="text-ui-fg-subtle">
                                  Video
                                </Text>
                              ) : (
                                
                                <img
                                  src={url}
                                  alt={entry.filename ?? "Bukti"}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </a>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Existing refund record */}
                  {dispute.refund_status === "recorded" && (
                    <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
                      <Text size="small" weight="plus">
                        Refund tercatat
                      </Text>
                      <Text size="small" className="mt-1">
                        {formatAmount(
                          dispute.refund_amount ?? 0,
                          dispute.currency_code
                        )}{" "}
                        ·{" "}
                        {dispute.refund_method
                          ? REFUND_METHOD_LABEL[
                              dispute.refund_method as RefundMethod
                            ] ?? dispute.refund_method
                          : "—"}
                      </Text>
                      {(dispute.refund_bank_name ||
                        dispute.refund_account_number ||
                        dispute.refund_account_holder) && (
                        <Text size="xsmall" className="text-ui-fg-subtle">
                          Rekening:{" "}
                          {[
                            dispute.refund_bank_name,
                            dispute.refund_account_number,
                            dispute.refund_account_holder,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      )}
                      {dispute.refund_note && (
                        <Text size="xsmall" className="text-ui-fg-subtle">
                          Catatan: {dispute.refund_note}
                        </Text>
                      )}
                    </div>
                  )}

                  {/* Admin notes */}
                  {dispute.rejection_reason && (
                    <div className="border-ui-border-base bg-ui-bg-base rounded-lg border px-4 py-3">
                      <Text size="small" weight="plus" className="text-ui-fg-error">
                        Ditolak
                      </Text>
                      <Text size="small" className="mt-1">
                        {dispute.rejection_reason}
                      </Text>
                    </div>
                  )}
                  {dispute.admin_note && (
                    <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Catatan admin
                      </Text>
                      <Text size="small">{dispute.admin_note}</Text>
                    </div>
                  )}

                  {/* Decision */}
                  {availableActions.length === 0 ? (
                    <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
                      <Text size="small" className="text-ui-fg-subtle">
                        Pengajuan ini sudah final (tidak ada aksi lanjutan).
                      </Text>
                    </div>
                  ) : (
                    <div className="border-ui-border-base rounded-lg border px-4 py-4">
                      <Text size="small" weight="plus">
                        Ambil tindakan
                      </Text>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {availableActions.map((option) => (
                          <Button
                            key={option}
                            size="small"
                            variant={
                              option === "reject" ? "danger" : "secondary"
                            }
                            onClick={() => setAction(option)}
                            disabled={reviewMutation.isPending}
                          >
                            {ACTION_LABEL[option]}
                          </Button>
                        ))}
                      </div>

                      {action && (
                        <div className="mt-4 flex flex-col gap-y-4 border-t border-ui-border-base pt-4">
                          {action === "reject" && (
                            <div className="flex flex-col gap-y-2">
                              <Label size="small" weight="plus">
                                Alasan Penolakan (wajib)
                              </Label>
                              <Textarea
                                value={rejectionReason}
                                onChange={(event) =>
                                  setRejectionReason(event.target.value)
                                }
                                placeholder="Jelaskan alasan pengajuan ditolak…"
                                rows={3}
                              />
                            </div>
                          )}

                          {action === "record_refund" && (
                            <>
                              {refundingAsCod && (
                                <Text
                                  size="xsmall"
                                  className="bg-ui-bg-subtle rounded px-3 py-2 text-ui-fg-subtle"
                                >
                                  Pesanan/kasus COD: catat sebagai pengembalian
                                  tunai/penyesuaian, bukan dana online yang
                                  ter-capture.
                                </Text>
                              )}
                              <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
                                <Text size="small" weight="plus">
                                  Rekening Tujuan Refund (transfer manual)
                                </Text>
                                {detail?.has_refund_account ? (
                                  <Text
                                    size="xsmall"
                                    className="mt-1 text-ui-fg-subtle"
                                  >
                                    Terisi otomatis dari data rekening yang
                                    disimpan pelanggan. Anda masih bisa
                                    mengubahnya bila perlu.
                                  </Text>
                                ) : (
                                  <Text
                                    size="xsmall"
                                    className="mt-1 text-ui-fg-subtle"
                                  >
                                    Pelanggan belum mengisi data rekening di
                                    akunnya. Isi manual di bawah untuk
                                    melanjutkan transfer.
                                  </Text>
                                )}
                                <div className="mt-3 grid grid-cols-2 gap-4">
                                  <div className="flex flex-col gap-y-2">
                                    <Label size="small" weight="plus">
                                      Bank
                                    </Label>
                                    <Input
                                      value={refundBankName}
                                      onChange={(event) =>
                                        setRefundBankName(event.target.value)
                                      }
                                      placeholder="cth. BCA"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-y-2">
                                    <Label size="small" weight="plus">
                                      Nomor Rekening
                                    </Label>
                                    <Input
                                      value={refundAccountNumber}
                                      onChange={(event) =>
                                        setRefundAccountNumber(
                                          event.target.value
                                        )
                                      }
                                      placeholder="cth. 1234567890"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-y-2 col-span-2">
                                    <Label size="small" weight="plus">
                                      Atas Nama
                                    </Label>
                                    <Input
                                      value={refundAccountHolder}
                                      onChange={(event) =>
                                        setRefundAccountHolder(
                                          event.target.value
                                        )
                                      }
                                      placeholder="Nama pemilik rekening"
                                    />
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-col gap-y-2">
                                <Label size="small" weight="plus">
                                  Nominal Refund (wajib)
                                </Label>
                                <Input
                                  type="number"
                                  min={0}
                                  value={refundAmount}
                                  onChange={(event) =>
                                    setRefundAmount(event.target.value)
                                  }
                                  placeholder="cth. 150000"
                                />
                              </div>
                              <div className="flex flex-col gap-y-2">
                                <Label size="small" weight="plus">
                                  Catatan Refund (opsional)
                                </Label>
                                <Input
                                  value={refundNote}
                                  onChange={(event) =>
                                    setRefundNote(event.target.value)
                                  }
                                  placeholder="Catatan internal pencatatan refund"
                                />
                              </div>
                            </>
                          )}

                          <div className="flex flex-col gap-y-2">
                            <Label size="small" weight="plus">
                              Catatan Admin (opsional)
                            </Label>
                            <Textarea
                              value={adminNote}
                              onChange={(event) =>
                                setAdminNote(event.target.value)
                              }
                              placeholder="Catatan yang bisa dilihat pelanggan…"
                              rows={2}
                            />
                          </div>

                          <div className="flex items-center justify-end gap-x-2">
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={resetForm}
                              disabled={reviewMutation.isPending}
                            >
                              Batal
                            </Button>
                            <Button
                              size="small"
                              variant="primary"
                              isLoading={reviewMutation.isPending}
                              onClick={handleConfirm}
                            >
                              Konfirmasi {ACTION_LABEL[action]}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <Toaster />
    </Container>
  )
}

export default DisputesPage
