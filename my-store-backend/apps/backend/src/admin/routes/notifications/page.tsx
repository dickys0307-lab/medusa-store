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

const TYPE_LABEL: Record<string, string> = {
  order_placed: "Order Dibuat",
  payment_captured: "Pembayaran Lunas",
  order_shipped: "Pesanan Dikirim",
  return_processed: "Retur Diproses",
  refund_processed: "Refund Diproses",
  abandoned_cart: "Belum Checkout",
  sample: "Uji Coba",
}

const STATUS_COLOR: Record<string, "green" | "red"> = {
  sent: "green",
  failed: "red",
}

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

const NotificationsPage = () => {
  const queryClient = useQueryClient()

  const [open, setOpen] = useState(false)
  const [type, setType] = useState<string>("sample")
  const [to, setTo] = useState("")
  const [referenceId, setReferenceId] = useState("")
  const [secondaryId, setSecondaryId] = useState("")
  const [stage, setStage] = useState<"requested" | "received">("requested")

  const notificationsQuery = useQuery({
    queryKey: ["email-notifications"],
    queryFn: () =>
      fetchJson<{ notifications: EmailNotification[] }>(
        "/admin/email-notifications?limit=150"
      ),
  })

  const notifications = notificationsQuery.data?.notifications ?? []
  const failedCount = notifications.filter((item) => item.status === "failed").length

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
      } else if (data.type === "abandoned_cart") {
        toast.success(
          `Pengecekan selesai. ${data.processed ?? 0} cart diperiksa, ${
            data.sent ?? 0
          } email terkirim.`
        )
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

  const handleSubmit = () => {
    const payload: Record<string, unknown> = { type, force: true }
    if (to.trim()) {
      payload.to = to.trim()
    }

    if (type === "order_placed" || type === "order_shipped" || type === "return_processed") {
      payload.order_id = referenceId.trim()
    } else if (type === "payment_captured" || type === "refund_processed") {
      payload.payment_id = referenceId.trim()
    } else if (type === "abandoned_cart") {
      if (referenceId.trim()) {
        payload.cart_id = referenceId.trim()
      }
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

  const referenceLabel =
    type === "order_placed" || type === "order_shipped" || type === "return_processed"
      ? "Order ID"
      : type === "payment_captured" || type === "refund_processed"
      ? "Payment ID"
      : type === "abandoned_cart"
      ? "Cart ID (opsional)"
      : null

  const referencePlaceholder =
    type === "payment_captured" || type === "refund_processed"
      ? "mis. pay_01H..."
      : type === "abandoned_cart"
      ? "Kosongkan untuk memeriksa semua cart"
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
            Riwayat email otomatis (order dibuat, pembayaran lunas, pesanan
            dikirim, retur/refund diproses, pengingat belum checkout) dan tombol
            uji kirim langsung dari dashboard.
          </Text>
        </div>
        <Button size="small" variant="primary" onClick={() => setOpen(true)}>
          Kirim Email Uji
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
        <Text size="small" leading="compact">
          Total log: <span className="font-semibold">{notifications.length}</span>
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Gagal terkirim: <span className="font-semibold">{failedCount}</span>
        </Text>
      </div>

      <div className="px-6 py-4">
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
                      {TYPE_LABEL[item.type] ?? item.type}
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
                    <Select.Item value="return_processed">
                      {TYPE_LABEL.return_processed}
                    </Select.Item>
                    <Select.Item value="refund_processed">
                      {TYPE_LABEL.refund_processed}
                    </Select.Item>
                    <Select.Item value="abandoned_cart">
                      {TYPE_LABEL.abandoned_cart} — picu pengecekan manual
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

      <Toaster />
    </Container>
  )
}

export default NotificationsPage
