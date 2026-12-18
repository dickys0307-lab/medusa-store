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
  Switch,
  Table,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useMemo, useState } from "react"

type AdminVariant = {
  id: string
  title?: string | null
  prices?: Array<{ currency_code: string; amount: number }> | null
}

type AdminProduct = {
  id: string
  title: string
  variants?: AdminVariant[] | null
}

type FlashSaleRow = {
  id: string
  product_id: string
  variant_id: string | null
  product_title: string | null
  variant_title: string | null
  title: string | null
  type: string
  status: string
  sale_price: number | null
  original_price: number | null
  discount_percent: number | null
  starts_at: string | null
  ends_at: string | null
  price_list_id: string | null
}

type RibbonTypeRow = {
  id: string
  label: string
  code: string
  color: string
}

type BadgeColor = "grey" | "green" | "red" | "orange" | "blue" | "purple"

const BADGE_COLORS: BadgeColor[] = [
  "orange",
  "blue",
  "purple",
  "green",
  "red",
  "grey",
]

const toBadgeColor = (value?: string | null): BadgeColor =>
  BADGE_COLORS.includes(value as BadgeColor) ? (value as BadgeColor) : "grey"

/**
 * The three ribbons that ship with the store. Custom ribbons created via the
 * "Tambah Ribbon" flow are appended to this list at runtime.
 */
const BUILTIN_RIBBONS: {
  value: string
  selectLabel: string
  badge: string
  color: BadgeColor
}[] = [
  {
    value: "flash_sale",
    selectLabel: "Flash Sale (harga khusus + ribbon FLASH SALE)",
    badge: "FLASH SALE",
    color: "orange",
  },
  { value: "hot_sale", selectLabel: "Hot Sale (ribbon HOT SALE)", badge: "HOT SALE", color: "blue" },
  { value: "top_pick", selectLabel: "Top Pick (ribbon TOP PICK)", badge: "TOP PICK", color: "purple" },
]

const FlashSaleIcon = () => (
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
    <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" />
  </svg>
)

export const config = defineRouteConfig({
  label: "Flash Sale",
  icon: FlashSaleIcon,
  rank: 30,
})

const formatRupiah = (value?: number | null) =>
  typeof value === "number"
    ? `Rp ${value.toLocaleString("id-ID")}`
    : "—"

const formatPeriod = (row: FlashSaleRow) => {
  if (!row.starts_at && !row.ends_at) {
    return "Selamanya"
  }
  const format = (value: string) =>
    new Date(value).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    })
  const from = row.starts_at ? format(row.starts_at) : "sekarang"
  const to = row.ends_at ? format(row.ends_at) : "seterusnya"
  return `${from} → ${to}`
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

const FlashSalePage = () => {
  const queryClient = useQueryClient()

  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [productId, setProductId] = useState("")
  const [variantId, setVariantId] = useState("")
  const [type, setType] = useState("flash_sale")
  const [salePrice, setSalePrice] = useState("")
  const [originalPrice, setOriginalPrice] = useState("")
  const [discountPercent, setDiscountPercent] = useState("")
  const [active, setActive] = useState(true)
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")

  const [ribbonOpen, setRibbonOpen] = useState(false)
  const [ribbonLabel, setRibbonLabel] = useState("")
  const [ribbonCode, setRibbonCode] = useState("")
  const [ribbonColor, setRibbonColor] = useState<BadgeColor>("orange")

  const productsQuery = useQuery({
    queryKey: ["flash-sale", "products"],
    queryFn: () =>
      fetchJson<{ products: AdminProduct[] }>(
        "/admin/products?limit=100&fields=*variants,*variants.prices"
      ),
  })

  const ribbonTypesQuery = useQuery({
    queryKey: ["flash-sale", "ribbon-types"],
    queryFn: () =>
      fetchJson<{ ribbon_types: RibbonTypeRow[] }>(
        "/admin/flash-sale/ribbon-types"
      ),
  })

  const itemsQuery = useQuery({
    queryKey: ["flash-sale", "items"],
    queryFn: () => fetchJson<{ items: FlashSaleRow[] }>("/admin/flash-sale"),
  })

  const products = productsQuery.data?.products ?? []
  const items = itemsQuery.data?.items ?? []
  const customRibbons = ribbonTypesQuery.data?.ribbon_types ?? []

  // Built-in ribbons first, then every admin-created custom ribbon, so the
  // "Tipe Ribbon" dropdown always reflects what has been saved.
  const ribbonOptions = useMemo(
    () => [
      ...BUILTIN_RIBBONS,
      ...customRibbons.map((ribbon) => ({
        value: ribbon.code,
        selectLabel: ribbon.label,
        badge: ribbon.label.toUpperCase(),
        color: toBadgeColor(ribbon.color),
      })),
    ],
    [customRibbons]
  )

  const ribbonMeta = useMemo(() => {
    const map: Record<string, { badge: string; color: BadgeColor }> = {}
    for (const option of ribbonOptions) {
      map[option.value] = { badge: option.badge, color: option.color }
    }
    return map
  }, [ribbonOptions])

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === productId),
    [products, productId]
  )

  const variants = selectedProduct?.variants ?? []

  const resetForm = () => {
    setEditingId(null)
    setProductId("")
    setVariantId("")
    setType("flash_sale")
    setSalePrice("")
    setOriginalPrice("")
    setDiscountPercent("")
    setActive(true)
    setStartsAt("")
    setEndsAt("")
  }

  const closeModal = () => {
    setOpen(false)
    resetForm()
  }

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["flash-sale", "items"] })

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      if (editingId) {
        return fetchJson(`/admin/flash-sale/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      }
      return fetchJson("/admin/flash-sale", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => {
      toast.success(
        editingId ? "Flash sale diperbarui." : "Flash sale ditambahkan."
      )
      invalidate()
      closeModal()
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson(`/admin/flash-sale/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Flash sale dihapus.")
      invalidate()
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const createRibbonMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      fetchJson("/admin/flash-sale/ribbon-types", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success("Tipe ribbon ditambahkan.")
      queryClient.invalidateQueries({
        queryKey: ["flash-sale", "ribbon-types"],
      })
      setRibbonOpen(false)
      setRibbonLabel("")
      setRibbonCode("")
      setRibbonColor("orange")
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const deleteRibbonMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson(`/admin/flash-sale/ribbon-types/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Tipe ribbon dihapus.")
      queryClient.invalidateQueries({
        queryKey: ["flash-sale", "ribbon-types"],
      })
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const openRibbonModal = () => {
    setRibbonLabel("")
    setRibbonCode("")
    setRibbonColor("orange")
    setRibbonOpen(true)
  }

  const handleRibbonSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!ribbonLabel.trim()) {
      toast.error("Nama / label ribbon wajib diisi.")
      return
    }
    createRibbonMutation.mutate({
      label: ribbonLabel.trim(),
      code: ribbonCode.trim() || undefined,
      color: ribbonColor,
    })
  }

  const handleDeleteRibbon = (ribbon: RibbonTypeRow) => {
    const confirmed = window.confirm(`Hapus tipe ribbon "${ribbon.label}"?`)
    if (confirmed) {
      deleteRibbonMutation.mutate(ribbon.id)
    }
  }

  const handleProductChange = (value: string) => {
    setProductId(value)
    const nextProduct = products.find((product) => product.id === value)
    const firstVariant = nextProduct?.variants?.[0]
    setVariantId(firstVariant?.id ?? "")
    const idrPrice = firstVariant?.prices?.find(
      (price) => price.currency_code?.toLowerCase() === "idr"
    )
    setOriginalPrice(idrPrice?.amount ? String(idrPrice.amount) : "")
  }

  const handleVariantChange = (value: string) => {
    setVariantId(value)
    const variant = variants.find((item) => item.id === value)
    const idrPrice = variant?.prices?.find(
      (price) => price.currency_code?.toLowerCase() === "idr"
    )
    if (idrPrice?.amount) {
      setOriginalPrice(String(idrPrice.amount))
    }
  }

  const openCreate = () => {
    resetForm()
    setOpen(true)
  }

  const openEdit = (row: FlashSaleRow) => {
    setEditingId(row.id)
    setProductId(row.product_id)
    setVariantId(row.variant_id ?? "")
    setType(row.type)
    setSalePrice(row.sale_price != null ? String(row.sale_price) : "")
    setOriginalPrice(row.original_price != null ? String(row.original_price) : "")
    setDiscountPercent(
      row.discount_percent != null ? String(row.discount_percent) : ""
    )
    setActive(row.status === "active")
    setStartsAt(
      row.starts_at ? new Date(row.starts_at).toISOString().slice(0, 16) : ""
    )
    setEndsAt(row.ends_at ? new Date(row.ends_at).toISOString().slice(0, 16) : "")
    setOpen(true)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const product = products.find((item) => item.id === productId)
    const variant = product?.variants?.find((item) => item.id === variantId)

    const payload: Record<string, unknown> = {
      product_id: productId,
      variant_id: variantId || null,
      product_title: product?.title ?? null,
      variant_title: variant?.title ?? null,
      type,
      status: active ? "active" : "inactive",
      sale_price: salePrice ? Number(salePrice) : null,
      original_price: originalPrice ? Number(originalPrice) : null,
      discount_percent: discountPercent ? Number(discountPercent) : null,
      starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      ends_at: endsAt ? new Date(endsAt).toISOString() : null,
    }

    saveMutation.mutate(payload)
  }

  const handleDelete = (row: FlashSaleRow) => {
    const confirmed = window.confirm(
      `Hapus "${row.product_title ?? row.product_id}" dari Flash Sale? Harga khususnya juga akan dihapus.`
    )
    if (confirmed) {
      deleteMutation.mutate(row.id)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Flash Sale &amp; Ribbons</Heading>
          <Text className="mt-1" size="small" leading="compact">
            Kelola harga flash sale dan ribbon produk (Flash Sale, Hot Sale, Top
            Pick). Harga flash sale otomatis tersinkron ke kartu produk, keranjang,
            dan checkout.
          </Text>
        </div>
        <div className="flex items-center gap-x-2">
          <Button size="small" variant="secondary" onClick={openRibbonModal}>
            Tambah Ribbon
          </Button>
          <Button size="small" variant="primary" onClick={openCreate}>
            Tambah Produk
          </Button>
        </div>
      </div>

      <div className="px-6 py-4">
        {itemsQuery.isLoading ? (
          <Text size="small">Memuat data flash sale…</Text>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-y-2 py-12 text-center">
            <Heading level="h2">Belum ada Flash Sale</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Klik &ldquo;Tambah Produk&rdquo; untuk memulai promosi pertama Anda.
            </Text>
          </div>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Produk</Table.HeaderCell>
                <Table.HeaderCell>Ribbon</Table.HeaderCell>
                <Table.HeaderCell>Harga</Table.HeaderCell>
                <Table.HeaderCell>Periode</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Aksi</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {items.map((row) => (
                <Table.Row key={row.id}>
                  <Table.Cell>
                    <div className="flex flex-col">
                      <Text size="small" leading="compact" weight="plus">
                        {row.product_title ?? row.product_id}
                      </Text>
                      {row.variant_title && (
                        <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
                          {row.variant_title}
                        </Text>
                      )}
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge
                      size="2xsmall"
                      color={ribbonMeta[row.type]?.color ?? "grey"}
                    >
                      {ribbonMeta[row.type]?.badge ?? row.type}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    {row.sale_price != null ? (
                      <div className="flex flex-col">
                        <Text size="small" leading="compact">
                          {formatRupiah(row.sale_price)}
                        </Text>
                        {row.original_price != null && (
                          <Text
                            size="xsmall"
                            leading="compact"
                            className="text-ui-fg-muted line-through"
                          >
                            {formatRupiah(row.original_price)}
                          </Text>
                        )}
                      </div>
                    ) : (
                      <Text size="small" className="text-ui-fg-subtle">
                        Tanpa diskon
                      </Text>
                    )}
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="xsmall" leading="compact">
                      {formatPeriod(row)}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={row.status === "active" ? "green" : "orange"}>
                      {row.status === "active" ? "Aktif" : "Nonaktif"}
                    </StatusBadge>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end gap-x-2">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => openEdit(row)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        variant="danger"
                        onClick={() => handleDelete(row)}
                        isLoading={
                          deleteMutation.isPending &&
                          deleteMutation.variables === row.id
                        }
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
      </div>

      <FocusModal
        open={open}
        onOpenChange={(value) => {
          if (!value) {
            closeModal()
          } else {
            setOpen(true)
          }
        }}
      >
        <FocusModal.Content>
          <form onSubmit={handleSubmit} className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>
                {editingId ? "Edit Flash Sale" : "Tambah Flash Sale / Ribbon"}
              </Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-5 overflow-auto">
              <div className="grid grid-cols-1 gap-5 small:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-product" size="small" weight="plus">
                    Produk
                  </Label>
                  <Select value={productId} onValueChange={handleProductChange}>
                    <Select.Trigger id="fs-product">
                      <Select.Value placeholder="Pilih produk" />
                    </Select.Trigger>
                    <Select.Content>
                      {products.map((product) => (
                        <Select.Item key={product.id} value={product.id}>
                          {product.title}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>

                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-variant" size="small" weight="plus">
                    Varian
                  </Label>
                  <Select
                    value={variantId}
                    onValueChange={handleVariantChange}
                    disabled={!productId}
                  >
                    <Select.Trigger id="fs-variant">
                      <Select.Value placeholder="Pilih varian" />
                    </Select.Trigger>
                    <Select.Content>
                      {variants.map((variant) => (
                        <Select.Item key={variant.id} value={variant.id}>
                          {variant.title ?? variant.id}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label htmlFor="fs-type" size="small" weight="plus">
                  Tipe Ribbon
                </Label>
                <Select value={type} onValueChange={setType}>
                  <Select.Trigger id="fs-type">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {ribbonOptions.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.selectLabel}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <div className="grid grid-cols-1 gap-5 small:grid-cols-3">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-sale-price" size="small" weight="plus">
                    Harga Flash Sale (Rp)
                  </Label>
                  <Input
                    id="fs-sale-price"
                    type="number"
                    min={0}
                    value={salePrice}
                    onChange={(event) => setSalePrice(event.target.value)}
                    placeholder="mis. 75000"
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-original-price" size="small" weight="plus">
                    Harga Normal (Rp)
                  </Label>
                  <Input
                    id="fs-original-price"
                    type="number"
                    min={0}
                    value={originalPrice}
                    onChange={(event) => setOriginalPrice(event.target.value)}
                    placeholder="terisi otomatis"
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-discount" size="small" weight="plus">
                    Diskon (%)
                  </Label>
                  <Input
                    id="fs-discount"
                    type="number"
                    min={0}
                    max={100}
                    value={discountPercent}
                    onChange={(event) => setDiscountPercent(event.target.value)}
                    placeholder="opsional"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 small:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-start" size="small" weight="plus">
                    Mulai (opsional)
                  </Label>
                  <Input
                    id="fs-start"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="fs-end" size="small" weight="plus">
                    Berakhir (opsional)
                  </Label>
                  <Input
                    id="fs-end"
                    type="datetime-local"
                    value={endsAt}
                    onChange={(event) => setEndsAt(event.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center gap-x-3">
                <Switch
                  id="fs-active"
                  checked={active}
                  onCheckedChange={setActive}
                />
                <Label htmlFor="fs-active" size="small" weight="plus">
                  Aktifkan sekarang (tampil di storefront)
                </Label>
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

      <FocusModal
        open={ribbonOpen}
        onOpenChange={(value) => {
          if (!value) {
            setRibbonOpen(false)
          } else {
            setRibbonOpen(true)
          }
        }}
      >
        <FocusModal.Content>
          <form onSubmit={handleRibbonSubmit} className="flex h-full flex-col">
            <FocusModal.Header>
              <Heading>Tambah Tipe Ribbon</Heading>
            </FocusModal.Header>

            <FocusModal.Body className="flex flex-col gap-y-5 overflow-auto">
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="rt-label" size="small" weight="plus">
                  Nama / Label Ribbon
                </Label>
                <Input
                  id="rt-label"
                  value={ribbonLabel}
                  onChange={(event) => setRibbonLabel(event.target.value)}
                  placeholder="mis. Bundling Hemat"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 small:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="rt-code" size="small" weight="plus">
                    Kode / Slug (opsional)
                  </Label>
                  <Input
                    id="rt-code"
                    value={ribbonCode}
                    onChange={(event) => setRibbonCode(event.target.value)}
                    placeholder="terisi otomatis dari nama"
                  />
                </div>

                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="rt-color" size="small" weight="plus">
                    Warna Badge
                  </Label>
                  <Select
                    value={ribbonColor}
                    onValueChange={(value) => setRibbonColor(value as BadgeColor)}
                  >
                    <Select.Trigger id="rt-color">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      {BADGE_COLORS.map((color) => (
                        <Select.Item key={color} value={color}>
                          {color}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Ribbon Kustom Saat Ini
                </Label>
                {customRibbons.length === 0 ? (
                  <Text size="small" className="text-ui-fg-subtle">
                    Belum ada ribbon kustom. Ribbon baru akan muncul di dropdown
                    &ldquo;Tipe Ribbon&rdquo;.
                  </Text>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {customRibbons.map((ribbon) => (
                      <div
                        key={ribbon.id}
                        className="border-ui-border-base flex items-center gap-2 rounded-md border px-2 py-1"
                      >
                        <Badge size="2xsmall" color={toBadgeColor(ribbon.color)}>
                          {ribbon.label.toUpperCase()}
                        </Badge>
                        <Text size="xsmall" className="text-ui-fg-subtle">
                          {ribbon.code}
                        </Text>
                        <button
                          type="button"
                          onClick={() => handleDeleteRibbon(ribbon)}
                          className="text-ui-fg-subtle hover:text-ui-fg-error"
                          aria-label={`Hapus ${ribbon.label}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </FocusModal.Body>

            <FocusModal.Footer>
              <div className="flex items-center justify-end gap-x-2">
                <Button
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={() => setRibbonOpen(false)}
                >
                  Tutup
                </Button>
                <Button
                  type="submit"
                  size="small"
                  variant="primary"
                  isLoading={createRibbonMutation.isPending}
                >
                  Simpan Ribbon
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

export default FlashSalePage
