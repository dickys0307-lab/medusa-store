import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Checkbox,
  Container,
  FocusModal,
  Heading,
  Input,
  Label,
  StatusBadge,
  Switch,
  Table,
  Tabs,
  Text,
  Textarea,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useState } from "react"

type VoucherTemplate = {
  title: string
  description?: string | null
  discount_type: "percentage" | "fixed" | "free_shipping"
  discount_value: number
  min_purchase?: number | null
  valid_days?: number
  promotion_id?: string | null
}

type VoucherTarget = "general" | "member" | "both"

type VoucherPromotionOption = {
  id: string
  code: string
  target_audience: VoucherTarget
  discount_type: "percentage" | "fixed" | "free_shipping"
  discount_value: number
  status: string
}

type MembershipPlan = {
  id: string
  name: string
  description: string | null
  price: number
  duration_days: number
  benefits: string[] | null
  voucher_templates: VoucherTemplate[] | null
  is_active: boolean
  sort_order: number
}

type MembershipMember = {
  id: string
  customer_id: string
  plan_name: string | null
  status: string
  amount: number | null
  payment_provider: string | null
  payment_reference: string | null
  started_at: string | null
  expires_at: string | null
  created_at: string
  customer: {
    email?: string | null
    first_name?: string | null
    last_name?: string | null
  } | null
}

type MembershipVoucher = {
  id: string
  customer_id: string
  promo_code: string
  title: string
  discount_type: string
  discount_value: number
  status: string
  expires_at: string | null
  customer?: {
    email?: string | null
    first_name?: string | null
    last_name?: string | null
  } | null
}

type PlanVoucher = {
  title: string
  description: string | null
  discount_type: "percentage" | "fixed" | "free_shipping"
  discount_value: number
  min_purchase: number | null
  valid_days: number
  promotion_id: string | null
  code: string | null
  target_audience: VoucherTarget
  status: string
}

type PlanVoucherGroup = {
  plan_id: string
  plan_name: string
  is_active: boolean
  vouchers: PlanVoucher[]
}

const MembershipIcon = () => (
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
    <path d="M3 8l4 4 5-6 5 6 4-4v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8z" />
    <circle cx="12" cy="5" r="1.4" />
  </svg>
)

export const config = defineRouteConfig({
  label: "Membership",
  icon: MembershipIcon,
  rank: 35,
})

const formatRupiah = (value?: number | null) =>
  typeof value === "number" ? `Rp ${value.toLocaleString("id-ID")}` : "—"

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—"

const STATUS_COLOR: Record<string, "green" | "orange" | "red" | "grey"> = {
  active: "green",
  pending: "orange",
  expired: "red",
  available: "green",
  used: "grey",
}

const TARGET_LABEL: Record<VoucherTarget, string> = {
  general: "General",
  member: "Member",
  both: "Keduanya",
}

const TARGET_COLOR: Record<VoucherTarget, "grey" | "purple" | "green"> = {
  general: "grey",
  member: "purple",
  both: "green",
}

const formatDiscount = (option: VoucherPromotionOption) =>
  option.discount_type === "percentage"
    ? `${option.discount_value}%`
    : option.discount_type === "free_shipping"
      ? "Gratis ongkir"
      : formatRupiah(option.discount_value)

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

const MembershipPage = () => {
  const queryClient = useQueryClient()

  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [price, setPrice] = useState("")
  const [durationDays, setDurationDays] = useState("30")
  const [benefitsText, setBenefitsText] = useState("")
  const [selectedVoucherIds, setSelectedVoucherIds] = useState<string[]>([])
  const [legacyVoucherCount, setLegacyVoucherCount] = useState(0)
  const [active, setActive] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)

  const plansQuery = useQuery({
    queryKey: ["membership", "plans"],
    queryFn: () => fetchJson<{ plans: MembershipPlan[] }>("/admin/membership/plans"),
  })

  const membersQuery = useQuery({
    queryKey: ["membership", "members"],
    queryFn: () =>
      fetchJson<{ members: MembershipMember[] }>("/admin/membership/members"),
  })

  const vouchersQuery = useQuery({
    queryKey: ["membership", "vouchers"],
    queryFn: () =>
      fetchJson<{
        plans: PlanVoucherGroup[]
        vouchers: MembershipVoucher[]
      }>("/admin/membership/vouchers"),
  })

  const promotionsQuery = useQuery({
    queryKey: ["membership", "promotions"],
    queryFn: () =>
      fetchJson<{ promotions: VoucherPromotionOption[] }>(
        "/admin/membership/promotions"
      ),
  })

  const plans = plansQuery.data?.plans ?? []
  const members = membersQuery.data?.members ?? []
  const vouchers = vouchersQuery.data?.vouchers ?? []
  const planVoucherGroups = vouchersQuery.data?.plans ?? []
  const promotionOptions = promotionsQuery.data?.promotions ?? []

  const resetForm = () => {
    setEditingId(null)
    setName("")
    setDescription("")
    setPrice("")
    setDurationDays("30")
    setBenefitsText("")
    setSelectedVoucherIds([])
    setLegacyVoucherCount(0)
    setActive(true)
    setFormError(null)
  }

  const closeModal = () => {
    setOpen(false)
    resetForm()
  }

  const invalidatePlans = () =>
    queryClient.invalidateQueries({ queryKey: ["membership", "plans"] })

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) =>
      editingId
        ? fetchJson(`/admin/membership/plans/${editingId}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : fetchJson("/admin/membership/plans", {
            method: "POST",
            body: JSON.stringify(payload),
          }),
    onSuccess: () => {
      toast.success(editingId ? "Paket diperbarui." : "Paket dibuat.")
      invalidatePlans()
      // The Voucher tab mirrors each plan's selected vouchers, so refresh it too.
      queryClient.invalidateQueries({ queryKey: ["membership", "vouchers"] })
      closeModal()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson(`/admin/membership/plans/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Paket dihapus.")
      invalidatePlans()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const confirmMutation = useMutation({
    mutationFn: (membershipId: string) =>
      fetchJson("/admin/membership/confirm", {
        method: "POST",
        body: JSON.stringify({ membership_id: membershipId }),
      }),
    onSuccess: () => {
      toast.success("Membership diaktifkan. Voucher telah diterbitkan.")
      queryClient.invalidateQueries({ queryKey: ["membership", "members"] })
      queryClient.invalidateQueries({ queryKey: ["membership", "vouchers"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const openCreate = () => {
    resetForm()
    setOpen(true)
  }

  const openEdit = (plan: MembershipPlan) => {
    setEditingId(plan.id)
    setName(plan.name)
    setDescription(plan.description ?? "")
    setPrice(String(plan.price ?? 0))
    setDurationDays(String(plan.duration_days ?? 30))
    setBenefitsText((plan.benefits ?? []).join("\n"))
    setSelectedVoucherIds(
      (plan.voucher_templates ?? [])
        .map((template) => template.promotion_id)
        .filter((id): id is string => Boolean(id))
    )
    setLegacyVoucherCount(
      (plan.voucher_templates ?? []).filter((template) => !template.promotion_id)
        .length
    )
    setActive(plan.is_active)
    setFormError(null)
    setOpen(true)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const payload = {
      name,
      description: description || null,
      price: price ? Number(price) : 0,
      duration_days: durationDays ? Number(durationDays) : 30,
      benefits: benefitsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      voucher_promotion_ids: selectedVoucherIds,
      is_active: active,
    }

    saveMutation.mutate(payload)
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Norda VIP Membership</Heading>
          <Text className="mt-1" size="small" leading="compact">
            Kelola paket VIP, pantau member aktif/pending, konfirmasi pembayaran
            manual, dan tinjau voucher yang beredar.
          </Text>
        </div>
        <Button size="small" variant="primary" onClick={openCreate}>
          Tambah Paket
        </Button>
      </div>

      <Tabs defaultValue="members">
        <div className="px-6">
          <Tabs.List>
            <Tabs.Trigger value="members">Member</Tabs.Trigger>
            <Tabs.Trigger value="plans">Paket VIP</Tabs.Trigger>
            <Tabs.Trigger value="vouchers">Voucher</Tabs.Trigger>
          </Tabs.List>
        </div>

        <Tabs.Content value="members" className="px-6 py-4">
          {membersQuery.isLoading ? (
            <Text size="small">Memuat member…</Text>
          ) : members.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              Belum ada member yang mendaftar.
            </Text>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Paket</Table.HeaderCell>
                  <Table.HeaderCell>Pembayaran</Table.HeaderCell>
                  <Table.HeaderCell>Berlaku s/d</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Aksi</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {members.map((member) => (
                  <Table.Row key={member.id}>
                    <Table.Cell>
                      <div className="flex flex-col">
                        <Text size="small" leading="compact" weight="plus">
                          {member.customer?.first_name
                            ? `${member.customer.first_name} ${
                                member.customer.last_name ?? ""
                              }`.trim()
                            : member.customer_id}
                        </Text>
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          {member.customer?.email ?? "—"}
                        </Text>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="small" leading="compact">
                        {member.plan_name ?? "—"}
                      </Text>
                      <Text
                        size="xsmall"
                        leading="compact"
                        className="text-ui-fg-subtle"
                      >
                        {formatRupiah(member.amount)}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-col">
                        <Badge size="2xsmall" color="blue">
                          {member.payment_provider ?? "manual"}
                        </Badge>
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          {member.payment_reference ?? "—"}
                        </Text>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="xsmall" leading="compact">
                        {formatDate(member.expires_at)}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <StatusBadge color={STATUS_COLOR[member.status] ?? "grey"}>
                        {member.status}
                      </StatusBadge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end">
                        {member.status === "pending" ? (
                          <Button
                            size="small"
                            variant="primary"
                            isLoading={
                              confirmMutation.isPending &&
                              confirmMutation.variables === member.id
                            }
                            onClick={() => confirmMutation.mutate(member.id)}
                          >
                            Konfirmasi &amp; Aktifkan
                          </Button>
                        ) : (
                          <Text size="xsmall" className="text-ui-fg-subtle">
                            —
                          </Text>
                        )}
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
        </Tabs.Content>

        <Tabs.Content value="plans" className="px-6 py-4">
          {plansQuery.isLoading ? (
            <Text size="small">Memuat paket…</Text>
          ) : plans.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              Belum ada paket VIP. Klik &ldquo;Tambah Paket&rdquo; untuk memulai.
            </Text>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Paket</Table.HeaderCell>
                  <Table.HeaderCell>Harga</Table.HeaderCell>
                  <Table.HeaderCell>Durasi</Table.HeaderCell>
                  <Table.HeaderCell>Voucher</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Aksi</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {plans.map((plan) => (
                  <Table.Row key={plan.id}>
                    <Table.Cell>
                      <div className="flex flex-col">
                        <Text size="small" leading="compact" weight="plus">
                          {plan.name}
                        </Text>
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          {plan.description ?? "—"}
                        </Text>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="small" leading="compact">
                        {formatRupiah(plan.price)}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="small" leading="compact">
                        {plan.duration_days} hari
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="xsmall" leading="compact">
                        {(plan.voucher_templates ?? []).length} voucher
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <StatusBadge
                        color={plan.is_active ? "green" : "orange"}
                      >
                        {plan.is_active ? "Aktif" : "Nonaktif"}
                      </StatusBadge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-x-2">
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => openEdit(plan)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          isLoading={
                            deleteMutation.isPending &&
                            deleteMutation.variables === plan.id
                          }
                          onClick={() => {
                            if (
                              window.confirm(
                                `Hapus paket "${plan.name}"? Member yang sudah ada tetap aman.`
                              )
                            ) {
                              deleteMutation.mutate(plan.id)
                            }
                          }}
                        >
                          Hapus
                        </Button>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
        </Tabs.Content>

        <Tabs.Content value="vouchers" className="px-6 py-4">
          <div className="flex flex-col gap-y-8">
            <div className="flex flex-col gap-y-3">
              <div>
                <Heading level="h2" className="text-base">
                  Voucher Paket VIP
                </Heading>
                <Text
                  size="small"
                  leading="compact"
                  className="mt-1 text-ui-fg-subtle"
                >
                  Voucher yang saat ini ditautkan ke tiap paket. Ubah pilihan
                  lewat tab &ldquo;Paket VIP&rdquo; &rarr; Edit agar daftar ini
                  ikut berubah.
                </Text>
              </div>

              {vouchersQuery.isLoading ? (
                <Text size="small">Memuat voucher paket…</Text>
              ) : planVoucherGroups.length === 0 ? (
                <Text size="small" className="text-ui-fg-subtle">
                  Belum ada paket VIP.
                </Text>
              ) : (
                <div className="flex flex-col gap-y-4">
                  {planVoucherGroups.map((group) => (
                    <div
                      key={group.plan_id}
                      className="overflow-hidden rounded-lg border border-ui-border-base"
                    >
                      <div className="flex items-center justify-between gap-x-3 border-b border-ui-border-base bg-ui-bg-subtle px-4 py-3">
                        <Text size="small" leading="compact" weight="plus">
                          {group.plan_name}
                        </Text>
                        <StatusBadge
                          color={group.is_active ? "green" : "orange"}
                        >
                          {group.is_active ? "Aktif" : "Nonaktif"}
                        </StatusBadge>
                      </div>

                      {group.vouchers.length === 0 ? (
                        <div className="px-4 py-3">
                          <Text size="xsmall" className="text-ui-fg-subtle">
                            Belum ada voucher dipilih. Buat voucher di menu
                            Promotions (target Member/Keduanya), lalu tautkan pada
                            paket ini.
                          </Text>
                        </div>
                      ) : (
                        <Table>
                          <Table.Header>
                            <Table.Row>
                              <Table.HeaderCell>Voucher</Table.HeaderCell>
                              <Table.HeaderCell>Kode</Table.HeaderCell>
                              <Table.HeaderCell>Nilai</Table.HeaderCell>
                              <Table.HeaderCell>Target</Table.HeaderCell>
                              <Table.HeaderCell>Status</Table.HeaderCell>
                            </Table.Row>
                          </Table.Header>
                          <Table.Body>
                            {group.vouchers.map((voucher, index) => (
                              <Table.Row
                                key={`${group.plan_id}-${
                                  voucher.promotion_id ?? index
                                }`}
                              >
                                <Table.Cell>
                                  <Text size="small" leading="compact">
                                    {voucher.title}
                                  </Text>
                                </Table.Cell>
                                <Table.Cell>
                                  {voucher.code ? (
                                    <Badge size="2xsmall" color="grey">
                                      {voucher.code}
                                    </Badge>
                                  ) : (
                                    <Text
                                      size="xsmall"
                                      leading="compact"
                                      className="text-ui-fg-subtle"
                                    >
                                      Dibuat saat aktivasi
                                    </Text>
                                  )}
                                </Table.Cell>
                                <Table.Cell>
                                  <Text size="small" leading="compact">
                                    {voucher.discount_type === "percentage"
                                      ? `${voucher.discount_value}%`
                                      : voucher.discount_type ===
                                          "free_shipping"
                                        ? `Gratis ongkir s/d ${formatRupiah(
                                            voucher.discount_value
                                          )}`
                                        : formatRupiah(voucher.discount_value)}
                                  </Text>
                                </Table.Cell>
                                <Table.Cell>
                                  <Badge
                                    size="2xsmall"
                                    color={
                                      TARGET_COLOR[voucher.target_audience]
                                    }
                                  >
                                    {TARGET_LABEL[voucher.target_audience]}
                                  </Badge>
                                </Table.Cell>
                                <Table.Cell>
                                  <StatusBadge
                                    color={
                                      STATUS_COLOR[voucher.status] ?? "grey"
                                    }
                                  >
                                    {voucher.status}
                                  </StatusBadge>
                                </Table.Cell>
                              </Table.Row>
                            ))}
                          </Table.Body>
                        </Table>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-y-3">
              <div>
                <Heading level="h2" className="text-base">
                  Voucher Terbit ke Member
                </Heading>
                <Text
                  size="small"
                  leading="compact"
                  className="mt-1 text-ui-fg-subtle"
                >
                  Riwayat voucher yang sudah diterbitkan otomatis saat membership
                  diaktifkan.
                </Text>
              </div>

              {vouchers.length === 0 ? (
                <Text size="small" className="text-ui-fg-subtle">
                  Belum ada voucher yang diterbitkan.
                </Text>
              ) : (
                <Table>
                  <Table.Header>
                    <Table.Row>
                      <Table.HeaderCell>Kode</Table.HeaderCell>
                      <Table.HeaderCell>Judul</Table.HeaderCell>
                      <Table.HeaderCell>Member</Table.HeaderCell>
                      <Table.HeaderCell>Nilai</Table.HeaderCell>
                      <Table.HeaderCell>Berlaku s/d</Table.HeaderCell>
                      <Table.HeaderCell>Status</Table.HeaderCell>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {vouchers.map((voucher) => (
                      <Table.Row key={voucher.id}>
                        <Table.Cell>
                          <Badge size="2xsmall" color="grey">
                            {voucher.promo_code}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell>
                          <Text size="small" leading="compact">
                            {voucher.title}
                          </Text>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex flex-col">
                            <Text size="small" leading="compact">
                              {voucher.customer?.first_name
                                ? `${voucher.customer.first_name} ${
                                    voucher.customer.last_name ?? ""
                                  }`.trim()
                                : "—"}
                            </Text>
                            <Text
                              size="xsmall"
                              leading="compact"
                              className="text-ui-fg-subtle"
                            >
                              {voucher.customer?.email ?? voucher.customer_id}
                            </Text>
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <Text size="small" leading="compact">
                            {voucher.discount_type === "percentage"
                              ? `${voucher.discount_value}%`
                              : formatRupiah(voucher.discount_value)}
                          </Text>
                        </Table.Cell>
                        <Table.Cell>
                          <Text size="xsmall" leading="compact">
                            {formatDate(voucher.expires_at)}
                          </Text>
                        </Table.Cell>
                        <Table.Cell>
                          <StatusBadge
                            color={STATUS_COLOR[voucher.status] ?? "grey"}
                          >
                            {voucher.status}
                          </StatusBadge>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              )}
            </div>
          </div>
        </Tabs.Content>
      </Tabs>

      <FocusModal
        open={open}
        onOpenChange={(value) => (value ? setOpen(true) : closeModal())}
      >
        <FocusModal.Content>
          <form onSubmit={handleSubmit} className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>{editingId ? "Edit Paket VIP" : "Tambah Paket VIP"}</Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-5 overflow-auto">
              <div className="grid grid-cols-1 gap-5 small:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="mp-name" size="small" weight="plus">
                    Nama Paket
                  </Label>
                  <Input
                    id="mp-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="mis. Norda VIP Pass"
                    required
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="mp-price" size="small" weight="plus">
                    Harga (Rp)
                  </Label>
                  <Input
                    id="mp-price"
                    type="number"
                    min={0}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    placeholder="mis. 29000"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="mp-description" size="small" weight="plus">
                  Deskripsi
                </Label>
                <Textarea
                  id="mp-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Deskripsi singkat paket."
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 small:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="mp-duration" size="small" weight="plus">
                    Durasi (hari)
                  </Label>
                  <Input
                    id="mp-duration"
                    type="number"
                    min={1}
                    value={durationDays}
                    onChange={(event) => setDurationDays(event.target.value)}
                    placeholder="30"
                  />
                </div>
                <div className="flex items-center gap-x-3 pt-6">
                  <Switch
                    id="mp-active"
                    checked={active}
                    onCheckedChange={setActive}
                  />
                  <Label htmlFor="mp-active" size="small" weight="plus">
                    Aktifkan paket ini di storefront
                  </Label>
                </div>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="mp-benefits" size="small" weight="plus">
                  Benefit (satu per baris)
                </Label>
                <Textarea
                  id="mp-benefits"
                  value={benefitsText}
                  onChange={(event) => setBenefitsText(event.target.value)}
                  rows={4}
                  placeholder={"Voucher Diskon Belanja 15%\nVoucher Potongan Rp 25.000"}
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <div className="flex items-center justify-between">
                  <Label size="small" weight="plus">
                    Voucher Member (dari Promotions)
                  </Label>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {selectedVoucherIds.length} dipilih
                  </Text>
                </div>

                {promotionsQuery.isLoading ? (
                  <Text size="small">Memuat voucher…</Text>
                ) : promotionOptions.length === 0 ? (
                  <div className="rounded-lg border border-ui-border-base bg-ui-bg-subtle px-4 py-3">
                    <Text size="small" leading="compact" weight="plus">
                      Belum ada voucher bertarget Member atau Keduanya.
                    </Text>
                    <Text
                      size="xsmall"
                      leading="compact"
                      className="mt-1 text-ui-fg-subtle"
                    >
                      Buat voucher di menu Promotions, lalu atur Target / Akses ke
                      &ldquo;Member&rdquo; atau &ldquo;Keduanya&rdquo; agar muncul
                      di sini.
                    </Text>
                  </div>
                ) : (
                  <div className="flex max-h-64 flex-col gap-y-1 overflow-auto rounded-lg border border-ui-border-base p-2">
                    {promotionOptions.map((option) => {
                      const checked = selectedVoucherIds.includes(option.id)
                      return (
                        <label
                          key={option.id}
                          className="flex cursor-pointer items-center justify-between gap-x-3 rounded-md px-2 py-2 hover:bg-ui-bg-subtle"
                        >
                          <div className="flex items-center gap-x-3">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) =>
                                setSelectedVoucherIds((prev) =>
                                  value === true
                                    ? [...prev, option.id]
                                    : prev.filter((id) => id !== option.id)
                                )
                              }
                            />
                            <div className="flex flex-col">
                              <Text size="small" leading="compact" weight="plus">
                                {option.code}
                              </Text>
                              <Text
                                size="xsmall"
                                leading="compact"
                                className="text-ui-fg-subtle"
                              >
                                {formatDiscount(option)}
                              </Text>
                            </div>
                          </div>
                          <Badge
                            size="2xsmall"
                            color={TARGET_COLOR[option.target_audience]}
                          >
                            {TARGET_LABEL[option.target_audience]}
                          </Badge>
                        </label>
                      )
                    })}
                  </div>
                )}

                <Text size="xsmall" className="text-ui-fg-subtle">
                  Voucher diambil dari menu Promotions (target Member / Keduanya).
                  Voucher terpilih otomatis diterbitkan saat member baru diaktifkan.
                  {legacyVoucherCount > 0
                    ? ` ${legacyVoucherCount} voucher bawaan paket ini tetap dipertahankan.`
                    : ""}
                </Text>
              </div>

              {formError && (
                <Text size="small" className="text-ui-fg-error">
                  {formError}
                </Text>
              )}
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
                  type="submit"
                  size="small"
                  variant="primary"
                  isLoading={saveMutation.isPending}
                >
                  Simpan
                </Button>
              </div>
            </FocusModal.Footer>
          </form>
        </FocusModal.Content>
      </FocusModal>

      <Toaster />
    </Container>
  )
}

export default MembershipPage
