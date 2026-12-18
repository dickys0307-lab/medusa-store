import { defineWidgetConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Container,
  Heading,
  Select,
  Table,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

/**
 * "Target / Akses" panel injected into the Promotions list.
 *
 * The core promotions table cannot grow extra columns from an extension, so
 * this widget mirrors the access target of every promotion as a readable badge
 * and lets the admin set it inline — including for a freshly created promotion
 * (whose create form has no injection point). It stays in sync because it
 * shares the `["promotions"]` query key the dashboard invalidates on changes.
 */

type VoucherTarget = "general" | "member" | "both"

type PromotionRow = {
  id: string
  code?: string | null
  metadata?: Record<string, unknown> | null
}

const TARGET_KEY = "target_audience"

const TARGETS: VoucherTarget[] = ["general", "member", "both"]

const TARGET_META: Record<
  VoucherTarget,
  { label: string; color: "grey" | "purple" | "green" }
> = {
  general: { label: "Non Member", color: "grey" },
  member: { label: "Member", color: "purple" },
  both: { label: "Keduanya", color: "green" },
}

const readTarget = (
  metadata?: Record<string, unknown> | null
): VoucherTarget => {
  const raw = metadata?.[TARGET_KEY]
  return raw === "member" || raw === "both" ? raw : "general"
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

const PromotionTargetListWidget = () => {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ["promotions", "membership-target-list"],
    queryFn: () =>
      fetchJson<{ promotions: PromotionRow[] }>("/admin/promotions?limit=200"),
  })

  const mutation = useMutation({
    mutationFn: ({
      promotion,
      target,
    }: {
      promotion: PromotionRow
      target: VoucherTarget
    }) =>
      fetchJson<unknown>(`/admin/promotions/${promotion.id}`, {
        method: "POST",
        body: JSON.stringify({
          metadata: { ...(promotion.metadata ?? {}), [TARGET_KEY]: target },
        }),
      }),
    onSuccess: () => {
      toast.success("Target akses voucher diperbarui.")
      queryClient.invalidateQueries({ queryKey: ["promotions"] })
      queryClient.invalidateQueries({ queryKey: ["membership"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const promotions = query.data?.promotions ?? []

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Target / Akses Voucher</Heading>
        <Text className="mt-1" size="small" leading="compact">
          Siapa yang bisa memakai tiap promotion — Non Member, Member, atau
          Keduanya. Ubah langsung dari kolom di bawah.
        </Text>
      </div>

      <div className="px-6 py-4">
        {query.isLoading ? (
          <Text size="small">Memuat target voucher…</Text>
        ) : promotions.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            Belum ada promotion. Buat voucher dulu untuk menentukan targetnya.
          </Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Kode</Table.HeaderCell>
                <Table.HeaderCell>Target / Akses</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Ubah</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {promotions.map((promotion) => {
                const target = readTarget(promotion.metadata)
                const meta = TARGET_META[target]
                const isBusy =
                  mutation.isPending &&
                  mutation.variables?.promotion.id === promotion.id

                return (
                  <Table.Row key={promotion.id}>
                    <Table.Cell>
                      <Text size="small" leading="compact" weight="plus">
                        {promotion.code ?? promotion.id}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge size="2xsmall" color={meta.color}>
                        {meta.label}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end">
                        <Select
                          size="small"
                          value={target}
                          disabled={isBusy}
                          onValueChange={(value) =>
                            mutation.mutate({
                              promotion,
                              target: value as VoucherTarget,
                            })
                          }
                        >
                          <Select.Trigger />
                          <Select.Content>
                            {TARGETS.map((value) => (
                              <Select.Item key={value} value={value}>
                                {TARGET_META[value].label}
                              </Select.Item>
                            ))}
                          </Select.Content>
                        </Select>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
        )}
      </div>

      <Toaster />
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "promotion.list",
})

export default PromotionTargetListWidget
