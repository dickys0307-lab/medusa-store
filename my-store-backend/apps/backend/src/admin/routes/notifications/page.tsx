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
  Tabs,
  Text,
  Textarea,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

type EmailNotification = {
  id: string
  to: string
  type: string
  reference_id: string | null
  reference_type: string | null
  subject: string | null
  status: string
  error: string | null
  message_id: string | null
  sent_at: string | null
  created_at: string
}

type EmailType = {
  id: string
  key: string
  name: string
  subject: string
  body: string
  trigger: string
  description: string | null
  is_active: boolean
  created_at: string
}

type TestResult = {
  type: string
  sent?: boolean
  skipped?: boolean
  error?: string
  processed?: number
}

const MailIcon = () => (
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
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
)

export const config = defineRouteConfig({
  label: "Email Notifications",
  icon: MailIcon,
  rank: 36,
})

/** Human labels for the log "type" column (trigger codes + legacy values). */
const TYPE_LABEL: Record<string, string> = {
  order_placed: "Pesanan Dibuat",
  payment_captured: "Pembayaran Lunas",
  order_shipped: "Pesanan Dikirim",
  order_canceled: "Pesanan Dibatalkan",
  order_completed: "Pesanan Selesai",
  return_processed: "Retur Diproses",
  refund_processed: "Refund Diproses",
  dispute_submitted: "Pengajuan Diterima",
  dispute_under_review: "Pengajuan Ditinjau",
  dispute_approved: "Pengajuan Disetujui",
  dispute_rejected: "Pengajuan Ditolak",
  dispute_received: "Barang Retur Diterima",
  dispute_update: "Dispute/Refund",
  manual: "Kirim Manual",
  sample: "Uji Coba",
}

const STATUS_COLOR: Record<string, "green" | "red"> = {
  sent: "green",
  failed: "red",
}

/** The 12 official triggers admin-created email types can be bound to. */
const TRIGGER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "manual", label: "Kirim Manual — hanya dikirim dari halaman ini" },
  { value: "order_placed", label: "Pesanan Dibuat / Menunggu Bayar" },
  { value: "payment_captured", label: "Pembayaran Berhasil / Lunas" },
  { value: "order_shipped", label: "Pesanan Dikirim" },
  { value: "order_canceled", label: "Pesanan Dibatalkan" },
  { value: "order_completed", label: "Pesanan Selesai" },
  { value: "dispute_submitted", label: "Pengajuan Retur / Komplain Diterima" },
  { value: "dispute_under_review", label: "Pengajuan Sedang Ditinjau" },
  { value: "dispute_approved", label: "Pengajuan Retur / Komplain Disetujui" },
  { value: "dispute_rejected", label: "Pengajuan Retur / Komplain Ditolak" },
  { value: "dispute_received", label: "Barang Retur Diterima" },
  { value: "refund_processed", label: "Dana Refund Ditransfer / Dicatat" },
]

const TRIGGER_LABEL: Record<string, string> = TRIGGER_OPTIONS.reduce(
  (acc, option) => {
    acc[option.value] = option.label
    return acc
  },
  {} as Record<string, string>
)

/** "Kondisi / Kapan Dikirim" — a plain-language explanation per trigger. */
const TRIGGER_CONDITION: Record<string, string> = {
  manual:
    "Dikirim manual oleh admin dari halaman Notifikasi Email (tidak terikat event apa pun).",
  order_placed:
    "Otomatis saat pesanan baru dibuat (event order.placed). Pelanggan menerima rincian pesanan & instruksi pembayaran.",
  payment_captured:
    "Otomatis saat pembayaran pesanan berhasil ditangkap / lunas (event payment.captured).",
  order_shipped:
    "Otomatis saat pesanan dikirim (event order.fulfillment_created). Memuat nama kurir & nomor resi.",
  order_canceled:
    "Otomatis saat pesanan dibatalkan (event order.canceled), baik oleh pelanggan maupun admin.",
  order_completed:
    "Otomatis saat pesanan ditandai selesai (event order.completed).",
  dispute_submitted:
    "Otomatis saat pelanggan mengirim pengajuan retur / komplain baru dari halaman pesanan.",
  dispute_under_review:
    "Otomatis saat admin mulai meninjau pengajuan (status menjadi under_review).",
  dispute_approved:
    "Otomatis saat admin menyetujui pengajuan (aksi approve).",
  dispute_rejected:
    "Otomatis saat admin menolak pengajuan (aksi reject). Memuat alasan penolakan.",
  dispute_received:
    "Otomatis saat barang retur ditandai diterima admin (aksi mark_received / event order.return_received).",
  refund_processed:
    "Otomatis saat dana refund ditransfer / dicatat admin (aksi record_refund / event payment.refunded). Memuat nominal & rekening tujuan.",
}

/**
 * Built-in system email types (one per automatic trigger). They are always
 * available; an admin-created type bound to the same trigger overrides them.
 */
const SYSTEM_TYPES: Array<{ trigger: string; name: string; subject: string }> = [
  {
    trigger: "order_placed",
    name: "Pesanan Dibuat / Menunggu Bayar",
    subject: "Pesanan {{order_number}} diterima — menunggu pembayaran",
  },
  {
    trigger: "payment_captured",
    name: "Pembayaran Berhasil / Lunas",
    subject: "Pembayaran {{order_number}} berhasil — pesanan sedang diproses",
  },
  {
    trigger: "order_shipped",
    name: "Pesanan Dikirim",
    subject: "Pesanan {{order_number}} sedang dikirim",
  },
  {
    trigger: "order_canceled",
    name: "Pesanan Dibatalkan",
    subject: "Pesanan {{order_number}} telah dibatalkan",
  },
  {
    trigger: "order_completed",
    name: "Pesanan Selesai",
    subject: "Pesanan {{order_number}} telah selesai — terima kasih!",
  },
  {
    trigger: "dispute_submitted",
    name: "Pengajuan Retur / Komplain Diterima",
    subject: "Pengajuan Anda untuk pesanan {{order_number}} telah kami terima",
  },
  {
    trigger: "dispute_under_review",
    name: "Pengajuan Sedang Ditinjau",
    subject: "Pembaruan pengajuan pesanan {{order_number}} — Sedang Ditinjau",
  },
  {
    trigger: "dispute_approved",
    name: "Pengajuan Retur / Komplain Disetujui",
    subject: "Pembaruan pengajuan pesanan {{order_number}} — Disetujui",
  },
  {
    trigger: "dispute_rejected",
    name: "Pengajuan Retur / Komplain Ditolak",
    subject: "Pembaruan pengajuan pesanan {{order_number}} — Ditolak",
  },
  {
    trigger: "dispute_received",
    name: "Barang Retur Diterima",
    subject: "Pembaruan pengajuan pesanan {{order_number}} — Barang Diterima",
  },
  {
    trigger: "refund_processed",
    name: "Dana Refund Ditransfer / Dicatat",
    subject: "Dana refund pesanan {{order_number}} telah dikembalikan",
  },
]

/** Testable triggers -> the test route type they map to. */
const TRIGGER_TO_TEST_TYPE: Record<string, string> = {
  order_placed: "order_placed",
  payment_captured: "payment_captured",
  order_shipped: "order_shipped",
  order_canceled: "order_canceled",
  order_completed: "order_completed",
  refund_processed: "refund_processed",
  dispute_submitted: "dispute_submitted",
  dispute_under_review: "dispute_under_review",
  dispute_approved: "dispute_approved",
  dispute_rejected: "dispute_rejected",
  dispute_received: "dispute_received",
}

const ORDER_TEST_TYPES = [
  "order_placed",
  "order_shipped",
  "order_canceled",
  "order_completed",
  "return_processed",
]
const PAYMENT_TEST_TYPES = ["payment_captured", "refund_processed"]
const DISPUTE_TEST_TYPES = [
  "dispute_submitted",
  "dispute_under_review",
  "dispute_approved",
  "dispute_rejected",
  "dispute_received",
]

const PLACEHOLDERS = [
  "{{customer_name}}",
  "{{order_number}}",
  "{{order_id}}",
  "{{status}}",
  "{{total}}",
  "{{subtotal}}",
  "{{currency}}",
  "{{items}}",
  "{{tracking_number}}",
  "{{courier}}",
  "{{courier_name}}",
  "{{refund_amount}}",
  "{{bank_name}}",
  "{{account_number}}",
  "{{account_holder}}",
  "{{rejection_reason}}",
  "{{storefront_url}}",
  "{{date}}",
]

/** Example values used to render the short in-modal preview. */
const SAMPLE_CONTEXT: Record<string, string> = {
  customer_name: "Budi Santoso",
  order_number: "#1234",
  order_id: "order_01HXXXX",
  order_display_id: "1234",
  status: "Dikirim",
  total: "Rp150.000",
  subtotal: "Rp140.000",
  currency: "IDR",
  items: "- Kaos Katun (M) x1\n- Topi Norda x2",
  tracking_number: "JNE123456789",
  courier: "JNE",
  courier_name: "JNE - Reguler",
  refund_amount: "Rp150.000",
  bank_name: "BCA",
  account_number: "1234567890",
  account_holder: "Budi Santoso",
  rejection_reason: "Barang di luar masa garansi.",
  storefront_url: "https://norda.id",
  date: "16 Desember 2026",
}

const renderPreview = (value: string): string =>
  value.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key: string) =>
    SAMPLE_CONTEXT[key] ?? `{{${key}}}`
  )

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—"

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

type TypeFormState = {
  name: string
  key: string
  subject: string
  body: string
  trigger: string
  description: string
  is_active: boolean
}

const EMPTY_FORM: TypeFormState = {
  name: "",
  key: "",
  subject: "",
  body: "",
  trigger: "manual",
  description: "",
  is_active: true,
}

const DEFAULT_BODY = `Halo {{customer_name}},

Berikut informasi untuk pesanan {{order_number}}.

Status: {{status}}
Total: {{total}}

{{items}}

Terima kasih telah berbelanja di Norda.
{{storefront_url}}`

type TypeRow = {
  key: string
  isSystem: boolean
  name: string
  trigger: string
  condition: string
  subject: string
  isActive: boolean
  overridden: boolean
  custom?: EmailType
}

const NotificationsPage = () => {
  const queryClient = useQueryClient()

  // --- Riwayat / uji kirim ---
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<string>("sample")
  const [to, setTo] = useState("")
  const [referenceId, setReferenceId] = useState("")
  const [secondaryId, setSecondaryId] = useState("")
  const [stage, setStage] = useState<"requested" | "received">("requested")

  // --- Kelola tipe email ---
  const [typeModalOpen, setTypeModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<TypeFormState>(EMPTY_FORM)

  const [sendModalOpen, setSendModalOpen] = useState(false)
  const [sendingType, setSendingType] = useState<EmailType | null>(null)
  const [sendOrderId, setSendOrderId] = useState("")
  const [sendTo, setSendTo] = useState("")

  const notificationsQuery = useQuery({
    queryKey: ["email-notifications"],
    queryFn: () =>
      fetchJson<{ notifications: EmailNotification[] }>(
        "/admin/email-notifications?limit=150"
      ),
  })

  const typesQuery = useQuery({
    queryKey: ["email-notification-types"],
    queryFn: () =>
      fetchJson<{ types: EmailType[] }>("/admin/email-notification-types"),
  })

  const notifications = notificationsQuery.data?.notifications ?? []
  const emailTypes = typesQuery.data?.types ?? []
  const failedCount = notifications.filter((item) => item.status === "failed").length

  // Active admin overrides per trigger (the most recent one wins, mirroring the backend).
  const activeOverrides = new Map<string, EmailType>()
  for (const item of emailTypes) {
    if (item.is_active && item.trigger !== "manual" && !activeOverrides.has(item.trigger)) {
      activeOverrides.set(item.trigger, item)
    }
  }

  const systemRows: TypeRow[] = SYSTEM_TYPES.map((sys) => {
    const override = activeOverrides.get(sys.trigger)
    return {
      key: `system:${sys.trigger}`,
      isSystem: true,
      name: sys.name,
      trigger: sys.trigger,
      condition: TRIGGER_CONDITION[sys.trigger] ?? "",
      subject: sys.subject,
      isActive: true,
      overridden: Boolean(override),
    }
  })

  const customRows: TypeRow[] = emailTypes.map((item) => ({
    key: `custom:${item.id}`,
    isSystem: false,
    name: item.name,
    trigger: item.trigger,
    condition: TRIGGER_CONDITION[item.trigger] ?? TRIGGER_LABEL[item.trigger] ?? item.trigger,
    subject: item.subject,
    isActive: item.is_active,
    overridden: false,
    custom: item,
  }))

  const closeModal = () => {
    setOpen(false)
    setType("sample")
    setTo("")
    setReferenceId("")
    setSecondaryId("")
    setStage("requested")
  }

  const testMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      fetchJson<TestResult>("/admin/email-notifications/test", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      if (data.error) {
        toast.error(`Gagal diproses: ${data.error}`)
      } else if (data.skipped) {
        toast.warning("Email dilewati (tidak ada email customer).")
      } else {
        toast.success("Email notifikasi berhasil diproses.")
      }
      queryClient.invalidateQueries({ queryKey: ["email-notifications"] })
      closeModal()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const smtpCheckMutation = useMutation({
    mutationFn: () =>
      fetchJson<{
        ok: boolean
        error: string | null
        config: { host: string; port: number; user: string; from: string } | null
      }>("/admin/email-notifications/smtp-check"),
    onSuccess: (data) => {
      if (data.ok) {
        toast.success(
          `SMTP tersambung ke ${data.config?.host ?? "-"}:${data.config?.port ?? "-"} sebagai ${
            data.config?.user ?? "-"
          }.`
        )
      } else {
        toast.error(data.error ?? "Koneksi SMTP gagal.")
      }
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const openCreateType = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, body: DEFAULT_BODY })
    setTypeModalOpen(true)
  }

  const openEditType = (item: EmailType) => {
    setEditingId(item.id)
    setForm({
      name: item.name,
      key: item.key,
      subject: item.subject,
      body: item.body,
      trigger: item.trigger,
      description: item.description ?? "",
      is_active: item.is_active,
    })
    setTypeModalOpen(true)
  }

  /** Opens the modal for a built-in type: edit its override if one exists. */
  const openOverrideType = (trigger: string) => {
    const existing = emailTypes.find((item) => item.trigger === trigger)
    if (existing) {
      openEditType(existing)
      return
    }
    const sys = SYSTEM_TYPES.find((item) => item.trigger === trigger)
    setEditingId(null)
    setForm({
      ...EMPTY_FORM,
      name: sys?.name ?? TRIGGER_LABEL[trigger] ?? "",
      subject: sys?.subject ?? "",
      body: DEFAULT_BODY,
      trigger,
    })
    setTypeModalOpen(true)
  }

  const closeTypeModal = () => {
    setTypeModalOpen(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  const saveTypeMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      editingId
        ? fetchJson<{ type: EmailType }>(
            `/admin/email-notification-types/${editingId}`,
            { method: "POST", body: JSON.stringify(payload) }
          )
        : fetchJson<{ type: EmailType }>("/admin/email-notification-types", {
            method: "POST",
            body: JSON.stringify(payload),
          }),
    onSuccess: () => {
      toast.success(
        editingId ? "Tipe email diperbarui." : "Tipe email baru ditambahkan."
      )
      queryClient.invalidateQueries({ queryKey: ["email-notification-types"] })
      closeTypeModal()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteTypeMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson<{ id: string }>(`/admin/email-notification-types/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      toast.success("Tipe email dihapus.")
      queryClient.invalidateQueries({ queryKey: ["email-notification-types"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const sendTypeMutation = useMutation({
    mutationFn: (payload: { id: string; body: Record<string, unknown> }) =>
      fetchJson<TestResult>(`/admin/email-notification-types/${payload.id}/send`, {
        method: "POST",
        body: JSON.stringify(payload.body),
      }),
    onSuccess: (data) => {
      if (data.sent) {
        toast.success("Email tipe kustom berhasil dikirim.")
      } else if (data.error) {
        toast.error(`Gagal: ${data.error}`)
      } else {
        toast.warning("Email tidak terkirim.")
      }
      queryClient.invalidateQueries({ queryKey: ["email-notifications"] })
      setSendModalOpen(false)
      setSendingType(null)
      setSendOrderId("")
      setSendTo("")
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const openTestForTrigger = (trigger: string) => {
    const mapped = TRIGGER_TO_TEST_TYPE[trigger]
    if (!mapped) {
      toast.warning("Uji kirim untuk tipe ini belum tersedia.")
      return
    }
    setType(mapped)
    setTo("")
    setReferenceId("")
    setSecondaryId("")
    setStage("requested")
    setOpen(true)
  }

  const insertPlaceholder = (token: string) => {
    setForm((prev) => ({
      ...prev,
      body: prev.body ? `${prev.body} ${token}` : token,
    }))
  }

  const handleSubmit = () => {
    const payload: Record<string, unknown> = { type, force: true }
    if (to.trim()) {
      payload.to = to.trim()
    }

    if (ORDER_TEST_TYPES.includes(type)) {
      payload.order_id = referenceId.trim()
    } else if (PAYMENT_TEST_TYPES.includes(type)) {
      payload.payment_id = referenceId.trim()
    } else if (DISPUTE_TEST_TYPES.includes(type)) {
      payload.dispute_id = referenceId.trim()
    }

    if (type === "order_shipped" && secondaryId.trim()) {
      payload.fulfillment_id = secondaryId.trim()
    }

    if (type === "return_processed") {
      if (secondaryId.trim()) {
        payload.return_id = secondaryId.trim()
      }
      payload.stage = stage
    }

    testMutation.mutate(payload)
  }

  const handleSaveType = () => {
    if (!form.name.trim() || !form.subject.trim() || !form.body.trim()) {
      toast.warning("Nama tipe, subjek email, dan isi pesan wajib diisi.")
      return
    }

    saveTypeMutation.mutate({
      name: form.name.trim(),
      key: form.key.trim() || undefined,
      subject: form.subject.trim(),
      body: form.body.trim(),
      trigger: form.trigger,
      description: form.description.trim() || null,
      is_active: form.is_active,
    })
  }

  const handleDeleteType = (item: EmailType) => {
    if (
      window.confirm(
        `Hapus tipe email "${item.name}"? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      deleteTypeMutation.mutate(item.id)
    }
  }

  const referenceLabel = ORDER_TEST_TYPES.includes(type)
    ? "Order ID"
    : PAYMENT_TEST_TYPES.includes(type)
    ? "Payment ID"
    : DISPUTE_TEST_TYPES.includes(type)
    ? "Dispute ID"
    : null

  const referencePlaceholder = PAYMENT_TEST_TYPES.includes(type)
    ? "mis. pay_01H..."
    : DISPUTE_TEST_TYPES.includes(type)
    ? "mis. dis_01H..."
    : "mis. order_01H..."

  const secondaryLabel =
    type === "order_shipped"
      ? "Fulfillment ID (opsional)"
      : type === "return_processed"
      ? "Return ID (opsional)"
      : null

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Notifikasi Email</Heading>
          <Text className="mt-1" size="small" leading="compact">
            Kelola seluruh tipe email transaksi &amp; retur/refund dan pantau
            riwayat pengirimannya.
          </Text>
        </div>
      </div>

      <Tabs defaultValue="types">
        <div className="px-6 pt-4">
          <Tabs.List>
            <Tabs.Trigger value="types">Daftar Tipe Email</Tabs.Trigger>
            <Tabs.Trigger value="logs">Riwayat Pengiriman</Tabs.Trigger>
          </Tabs.List>
        </div>

        {/* ---------------------------- Daftar Tipe Email ---------------------------- */}
        <Tabs.Content value="types">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div>
              <Text size="small" leading="compact" weight="plus">
                Tipe &amp; Template Email
              </Text>
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                Seluruh tipe bawaan sistem dan tipe kustom buatan Anda. Pilih
                “Atur Template” untuk mengganti template bawaan pada pemicu
                terkait, atau “+ Tambah Tipe” untuk membuat tipe baru.
              </Text>
            </div>
            <Button size="small" variant="primary" onClick={openCreateType}>
              + Tambah Tipe
            </Button>
          </div>

          <div className="px-6 pb-6">
            {typesQuery.isLoading ? (
              <Text size="small">Memuat tipe email…</Text>
            ) : (
              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>Nama Tipe</Table.HeaderCell>
                    <Table.HeaderCell>Kondisi / Kapan Dikirim</Table.HeaderCell>
                    <Table.HeaderCell>Subjek Email</Table.HeaderCell>
                    <Table.HeaderCell>Status</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Aksi</Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {[...systemRows, ...customRows].map((row) => (
                    <Table.Row key={row.key}>
                      <Table.Cell className="align-top">
                        <Text size="small" leading="compact" weight="plus">
                          {row.name}
                        </Text>
                        <div className="mt-1 flex items-center gap-x-1">
                          {row.isSystem ? (
                            <Badge size="2xsmall" color="grey">
                              Bawaan sistem
                            </Badge>
                          ) : (
                            <Badge size="2xsmall" color="blue">
                              Kustom
                            </Badge>
                          )}
                          <Text
                            size="xsmall"
                            leading="compact"
                            className="text-ui-fg-subtle"
                          >
                            {row.trigger}
                          </Text>
                        </div>
                      </Table.Cell>
                      <Table.Cell className="align-top">
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="max-w-[22rem]"
                        >
                          {row.condition}
                        </Text>
                      </Table.Cell>
                      <Table.Cell className="align-top">
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="max-w-[16rem]"
                        >
                          {row.subject}
                        </Text>
                      </Table.Cell>
                      <Table.Cell className="align-top">
                        <div className="flex flex-col gap-y-1">
                          <StatusBadge color={row.isActive ? "green" : "grey"}>
                            {row.isActive ? "Aktif" : "Nonaktif"}
                          </StatusBadge>
                          {row.isSystem && row.overridden ? (
                            <Text
                              size="xsmall"
                              leading="compact"
                              className="text-ui-fg-subtle"
                            >
                              Ditimpa template kustom
                            </Text>
                          ) : null}
                        </div>
                      </Table.Cell>
                      <Table.Cell className="align-top">
                        <div className="flex flex-wrap items-center justify-end gap-x-2">
                          {row.isSystem ? (
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={() => openOverrideType(row.trigger)}
                            >
                              Atur Template
                            </Button>
                          ) : null}
                          {row.custom ? (
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={() => openEditType(row.custom as EmailType)}
                            >
                              Edit
                            </Button>
                          ) : null}
                          {row.custom ? (
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={() => {
                                setSendingType(row.custom as EmailType)
                                setSendOrderId("")
                                setSendTo("")
                                setSendModalOpen(true)
                              }}
                            >
                              Uji Kirim
                            </Button>
                          ) : (
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={() => openTestForTrigger(row.trigger)}
                            >
                              Uji Kirim
                            </Button>
                          )}
                          {row.custom ? (
                            <Button
                              size="small"
                              variant="transparent"
                              className="text-ui-fg-error"
                              isLoading={
                                deleteTypeMutation.isPending &&
                                deleteTypeMutation.variables ===
                                  (row.custom as EmailType).id
                              }
                              onClick={() => handleDeleteType(row.custom as EmailType)}
                            >
                              Hapus
                            </Button>
                          ) : null}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            )}
          </div>
        </Tabs.Content>

        {/* ------------------------------ Riwayat ------------------------------ */}
        <Tabs.Content value="logs">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Text size="small" leading="compact">
                Total log: <span className="font-semibold">{notifications.length}</span>
              </Text>
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                Gagal terkirim: <span className="font-semibold">{failedCount}</span>
              </Text>
            </div>
            <div className="flex items-center gap-x-2">
              <Button
                size="small"
                variant="secondary"
                isLoading={smtpCheckMutation.isPending}
                onClick={() => smtpCheckMutation.mutate()}
              >
                Cek Koneksi SMTP
              </Button>
              <Button size="small" variant="primary" onClick={() => setOpen(true)}>
                Kirim Email Uji
              </Button>
            </div>
          </div>

          <div className="px-6 pb-6">
            {notificationsQuery.isLoading ? (
              <Text size="small">Memuat riwayat email…</Text>
            ) : notifications.length === 0 ? (
              <Text size="small" className="text-ui-fg-subtle">
                Belum ada notifikasi email yang terkirim.
              </Text>
            ) : (
              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>Tujuan</Table.HeaderCell>
                    <Table.HeaderCell>Tipe</Table.HeaderCell>
                    <Table.HeaderCell>Referensi</Table.HeaderCell>
                    <Table.HeaderCell>Status</Table.HeaderCell>
                    <Table.HeaderCell>Waktu</Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {notifications.map((item) => (
                    <Table.Row key={item.id}>
                      <Table.Cell>
                        <Text size="small" leading="compact" weight="plus">
                          {item.to}
                        </Text>
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          {item.subject ?? "—"}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <Badge size="2xsmall" color="grey">
                          {TYPE_LABEL[item.type] ??
                            (item.type.startsWith("custom:")
                              ? `Kustom: ${item.type.slice(7)}`
                              : item.type)}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="xsmall" leading="compact">
                          {item.reference_id ?? "—"}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex flex-col gap-y-1">
                          <StatusBadge color={STATUS_COLOR[item.status] ?? "grey"}>
                            {item.status === "sent" ? "Terkirim" : "Gagal"}
                          </StatusBadge>
                          {item.status === "failed" && item.error ? (
                            <Text
                              size="xsmall"
                              leading="compact"
                              className="text-ui-fg-error"
                            >
                              {item.error}
                            </Text>
                          ) : null}
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="xsmall" leading="compact">
                          {formatDate(item.sent_at ?? item.created_at)}
                        </Text>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            )}
          </div>
        </Tabs.Content>
      </Tabs>

      {/* --------------------------- Modal uji kirim --------------------------- */}
      <FocusModal
        open={open}
        onOpenChange={(value) => (value ? setOpen(true) : closeModal())}
      >
        <FocusModal.Content>
          <div className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>Uji Coba Notifikasi Email</Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-5 overflow-auto">
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="en-type" size="small" weight="plus">
                  Jenis Notifikasi
                </Label>
                <Select value={type} onValueChange={setType}>
                  <Select.Trigger id="en-type">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="sample">
                      {TYPE_LABEL.sample} — cek konfigurasi SMTP &amp; template
                    </Select.Item>
                    <Select.Item value="order_placed">
                      {TYPE_LABEL.order_placed}
                    </Select.Item>
                    <Select.Item value="payment_captured">
                      {TYPE_LABEL.payment_captured}
                    </Select.Item>
                    <Select.Item value="order_shipped">
                      {TYPE_LABEL.order_shipped} — resi &amp; kurir
                    </Select.Item>
                    <Select.Item value="order_canceled">
                      {TYPE_LABEL.order_canceled}
                    </Select.Item>
                    <Select.Item value="order_completed">
                      {TYPE_LABEL.order_completed}
                    </Select.Item>
                    <Select.Item value="return_processed">
                      {TYPE_LABEL.return_processed}
                    </Select.Item>
                    <Select.Item value="refund_processed">
                      {TYPE_LABEL.refund_processed}
                    </Select.Item>
                    <Select.Item value="dispute_submitted">
                      {TYPE_LABEL.dispute_submitted}
                    </Select.Item>
                    <Select.Item value="dispute_under_review">
                      {TYPE_LABEL.dispute_under_review}
                    </Select.Item>
                    <Select.Item value="dispute_approved">
                      {TYPE_LABEL.dispute_approved}
                    </Select.Item>
                    <Select.Item value="dispute_rejected">
                      {TYPE_LABEL.dispute_rejected}
                    </Select.Item>
                    <Select.Item value="dispute_received">
                      {TYPE_LABEL.dispute_received}
                    </Select.Item>
                  </Select.Content>
                </Select>
              </div>

              {referenceLabel && (
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="en-reference" size="small" weight="plus">
                    {referenceLabel}
                  </Label>
                  <Input
                    id="en-reference"
                    value={referenceId}
                    onChange={(event) => setReferenceId(event.target.value)}
                    placeholder={referencePlaceholder}
                  />
                </div>
              )}

              {type === "return_processed" && (
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="en-stage" size="small" weight="plus">
                    Tahap Retur
                  </Label>
                  <Select
                    value={stage}
                    onValueChange={(value) =>
                      setStage(value as "requested" | "received")
                    }
                  >
                    <Select.Trigger id="en-stage">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="requested">
                        Diajukan (requested)
                      </Select.Item>
                      <Select.Item value="received">
                        Diterima (received)
                      </Select.Item>
                    </Select.Content>
                  </Select>
                </div>
              )}

              {secondaryLabel && (
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="en-secondary" size="small" weight="plus">
                    {secondaryLabel}
                  </Label>
                  <Input
                    id="en-secondary"
                    value={secondaryId}
                    onChange={(event) => setSecondaryId(event.target.value)}
                    placeholder="Kosongkan untuk memakai data terbaru"
                  />
                </div>
              )}

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="en-to" size="small" weight="plus">
                  Tujuan Email (opsional)
                </Label>
                <Input
                  id="en-to"
                  type="email"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="Kosongkan untuk memakai email customer / default"
                />
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Isi alamat sendiri agar aman saat demo di localhost.
                </Text>
              </div>
            </FocusModal.Body>

            <FocusModal.Footer>
              <div className="flex items-center justify-end gap-x-2">
                <Button
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={closeModal}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant="primary"
                  isLoading={testMutation.isPending}
                  onClick={handleSubmit}
                >
                  Kirim
                </Button>
              </div>
            </FocusModal.Footer>
          </div>
        </FocusModal.Content>
      </FocusModal>

      {/* ------------------------- Modal tambah/edit tipe ------------------------- */}
      <FocusModal
        open={typeModalOpen}
        onOpenChange={(value) => (value ? setTypeModalOpen(true) : closeTypeModal())}
      >
        <FocusModal.Content>
          <div className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>{editingId ? "Edit Tipe Email" : "Tambah Tipe Email"}</Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-5 overflow-auto">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="et-name" size="small" weight="plus">
                    Nama Tipe Email
                  </Label>
                  <Input
                    id="et-name"
                    value={form.name}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="mis. Pesanan Dikirim"
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="et-key" size="small" weight="plus">
                    Kunci (opsional)
                  </Label>
                  <Input
                    id="et-key"
                    value={form.key}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, key: event.target.value }))
                    }
                    placeholder="otomatis dari nama"
                    disabled={Boolean(editingId)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="et-trigger" size="small" weight="plus">
                  Kondisi / Kapan Email Dikirim
                </Label>
                <Select
                  value={form.trigger}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, trigger: value }))
                  }
                >
                  <Select.Trigger id="et-trigger">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {TRIGGER_OPTIONS.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  {TRIGGER_CONDITION[form.trigger] ??
                    "Pilih kapan email ini dikirim."}
                </Text>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="et-subject" size="small" weight="plus">
                  Subjek Email
                </Label>
                <Input
                  id="et-subject"
                  value={form.subject}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, subject: event.target.value }))
                  }
                  placeholder="mis. Pesanan {{order_number}} sudah dikirim"
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="et-body" size="small" weight="plus">
                  Isi Pesan Email
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {PLACEHOLDERS.map((token) => (
                    <Button
                      key={token}
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => insertPlaceholder(token)}
                    >
                      {token}
                    </Button>
                  ))}
                </div>
                <Textarea
                  id="et-body"
                  rows={12}
                  value={form.body}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, body: event.target.value }))
                  }
                  placeholder="Tulis isi email. Klik tombol variabel di atas untuk menyisipkan placeholder."
                />
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Klik variabel untuk menyisipkannya ke akhir pesan.
                </Text>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Pratinjau Singkat
                </Label>
                <div className="rounded-md border border-ui-border-base bg-ui-bg-subtle p-3">
                  <Text size="small" leading="compact" weight="plus">
                    {renderPreview(form.subject) || "(subjek kosong)"}
                  </Text>
                  <Text
                    size="xsmall"
                    leading="compact"
                    className="mt-2 whitespace-pre-wrap text-ui-fg-subtle"
                  >
                    {renderPreview(form.body) || "(isi pesan kosong)"}
                  </Text>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="et-active" size="small" weight="plus">
                    Status
                  </Label>
                  <Select
                    value={form.is_active ? "active" : "inactive"}
                    onValueChange={(value) =>
                      setForm((prev) => ({ ...prev, is_active: value === "active" }))
                    }
                  >
                    <Select.Trigger id="et-active">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="active">Aktif</Select.Item>
                      <Select.Item value="inactive">Nonaktif</Select.Item>
                    </Select.Content>
                  </Select>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Tipe aktif akan menggantikan template bawaan pada pemicu terkait.
                  </Text>
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="et-desc" size="small" weight="plus">
                    Deskripsi (opsional)
                  </Label>
                  <Input
                    id="et-desc"
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Catatan internal tentang tipe ini"
                  />
                </div>
              </div>
            </FocusModal.Body>

            <FocusModal.Footer>
              <div className="flex items-center justify-end gap-x-2">
                <Button
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={closeTypeModal}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant="primary"
                  isLoading={saveTypeMutation.isPending}
                  onClick={handleSaveType}
                >
                  Simpan
                </Button>
              </div>
            </FocusModal.Footer>
          </div>
        </FocusModal.Content>
      </FocusModal>

      {/* ------------------------- Modal kirim tipe kustom ------------------------- */}
      <FocusModal
        open={sendModalOpen}
        onOpenChange={(value) => {
          setSendModalOpen(value)
          if (!value) {
            setSendingType(null)
          }
        }}
      >
        <FocusModal.Content>
          <div className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>Kirim: {sendingType?.name}</Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-5 overflow-auto">
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="st-order" size="small" weight="plus">
                  Order ID (opsional)
                </Label>
                <Input
                  id="st-order"
                  value={sendOrderId}
                  onChange={(event) => setSendOrderId(event.target.value)}
                  placeholder="mis. order_01H..."
                />
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Diisi agar placeholder (nama, nomor pesanan, total) terisi dari
                  data pesanan.
                </Text>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="st-to" size="small" weight="plus">
                  Tujuan Email (opsional)
                </Label>
                <Input
                  id="st-to"
                  type="email"
                  value={sendTo}
                  onChange={(event) => setSendTo(event.target.value)}
                  placeholder="Kosongkan untuk memakai email customer"
                />
              </div>
            </FocusModal.Body>

            <FocusModal.Footer>
              <div className="flex items-center justify-end gap-x-2">
                <Button
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={() => setSendModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant="primary"
                  isLoading={sendTypeMutation.isPending}
                  onClick={() => {
                    if (!sendingType) return
                    sendTypeMutation.mutate({
                      id: sendingType.id,
                      body: {
                        order_id: sendOrderId.trim() || undefined,
                        to: sendTo.trim() || undefined,
                      },
                    })
                  }}
                >
                  Kirim
                </Button>
              </div>
            </FocusModal.Footer>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <Toaster />
    </Container>
  )
}

export default NotificationsPage
