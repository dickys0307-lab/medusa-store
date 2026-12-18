import { defineWidgetConfig } from "@medusajs/admin-sdk"
import {
  Button,
  Container,
  Heading,
  RadioGroup,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

/**
 * "Target Akses" widget on the promotion detail page.
 *
 * Stores who may redeem the voucher/promotion on `promotion.metadata`
 * (`general` | `member` | `both`) so the storefront and the Membership voucher
 * picker can honour it — with a safe default of `general` for old promotions.
 */

type VoucherTarget = "general" | "member" | "both"

type PromotionLike = {
  id: string
  code?: string | null
  metadata?: Record<string, unknown> | null
}

const TARGET_KEY = "target_audience"

const OPTIONS: { value: VoucherTarget; label: string; description: string }[] = [
  {
    value: "general",
    label: "Non Member",
    description: "Bisa dipakai siapa saja tanpa harus menjadi member.",
  },
  {
    value: "member",
    label: "Member",
    description: "Khusus member VIP — muncul di daftar voucher paket Membership.",
  },
  {
    value: "both",
    label: "Keduanya",
    description: "Untuk umum sekaligus masuk daftar voucher member.",
  },
]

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

const PromotionTargetWidget = ({ data }: { data?: PromotionLike }) => {
  const queryClient = useQueryClient()
  const promotionId = data?.id

  const [target, setTarget] = useState<VoucherTarget>(() =>
    readTarget(data?.metadata)
  )

  const saved = readTarget(data?.metadata)
  const isDirty = target !== saved

  const mutation = useMutation({
    mutationFn: (value: VoucherTarget) =>
      fetchJson<unknown>(`/admin/promotions/${promotionId}`, {
        method: "POST",
        body: JSON.stringify({
          metadata: { ...(data?.metadata ?? {}), [TARGET_KEY]: value },
        }),
      }),
    onSuccess: () => {
      toast.success("Target akses voucher disimpan.")
      queryClient.invalidateQueries({ queryKey: ["promotions"] })
      queryClient.invalidateQueries({ queryKey: ["membership"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  if (!promotionId) {
    return null
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Target Akses</Heading>
        <Text className="mt-1" size="small" leading="compact">
          Tentukan siapa yang boleh memakai voucher ini.
        </Text>
      </div>

      <div className="px-6 py-4">
        <RadioGroup
          value={target}
          onValueChange={(value) => setTarget(value as VoucherTarget)}
        >
          {OPTIONS.map((option) => (
            <RadioGroup.ChoiceBox
              key={option.value}
              value={option.value}
              label={option.label}
              description={option.description}
              className="mb-2"
            />
          ))}
        </RadioGroup>
      </div>

      <div className="flex items-center justify-end gap-x-2 px-6 py-4">
        {data?.code ? (
          <Text size="xsmall" className="mr-auto text-ui-fg-subtle">
            {data.code}
          </Text>
        ) : null}
        <Button
          size="small"
          variant="primary"
          disabled={!isDirty}
          isLoading={mutation.isPending}
          onClick={() => mutation.mutate(target)}
        >
          Simpan
        </Button>
      </div>

      <Toaster />
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "promotion.details.side",
})

export default PromotionTargetWidget
