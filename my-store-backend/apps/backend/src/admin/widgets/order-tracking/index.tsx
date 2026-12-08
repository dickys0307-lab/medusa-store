import { defineWidgetConfig } from "@medusajs/admin-sdk"
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"

import {
  COURIER_DEFINITIONS,
  type ResolvedOrderTracking,
} from "../../../lib/order-tracking"

/**
 * Order tracking widget.
 *
 * Admins set the courier + resi (nomor waybill) here; it is stored consistently
 * on `order.metadata.tracking` through the `/admin/orders/:id/tracking` route so
 * the storefront can resolve it with the shared normaliser. Live manifest data
 * is then fetched on demand by the customer from RajaOngkir.
 */

type AdminOrder = {
  id: string
}

type TrackingResponse = {
  tracking: ResolvedOrderTracking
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

const OrderTrackingWidget = ({ data }: { data: AdminOrder }) => {
  const orderId = data?.id
  const queryClient = useQueryClient()

  const [courierCode, setCourierCode] = useState("jne")
  const [trackingNumber, setTrackingNumber] = useState("")
  const [service, setService] = useState("")
  const [copied, setCopied] = useState(false)

  const queryKey = ["order-tracking", orderId] as const

  const { data: current, isPending } = useQuery({
    queryKey,
    enabled: Boolean(orderId),
    queryFn: () =>
      fetchJson<TrackingResponse>(`/admin/orders/${orderId}/tracking`),
  })

  useEffect(() => {
    const tracking = current?.tracking
    if (!tracking) {
      return
    }

    if (tracking.courierCode) {
      setCourierCode(tracking.courierCode)
    }
    setTrackingNumber(tracking.trackingNumber ?? "")
    setService(tracking.service ?? "")
  }, [current])

  const saveMutation = useMutation({
    mutationFn: () =>
      fetchJson<TrackingResponse>(`/admin/orders/${orderId}/tracking`, {
        method: "POST",
        body: JSON.stringify({
          tracking_number: trackingNumber.trim(),
          courier_code: courierCode,
          service: service.trim() || undefined,
        }),
      }),
    onSuccess: (payload) => {
      queryClient.setQueryData(queryKey, payload)
      toast.success("Resi pengiriman tersimpan.")
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const handleCopy = async () => {
    const value = current?.tracking?.trackingNumber
    if (!value) {
      return
    }

    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Gagal menyalin resi.")
    }
  }

  const handleSave = () => {
    const value = trackingNumber.trim()
    if (value.length < 3) {
      toast.error("Nomor resi minimal 3 karakter.")
      return
    }

    saveMutation.mutate()
  }

  const trackingUrl = current?.tracking?.trackingUrl

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Resi Pengiriman</Heading>
        <Text size="small" className="text-ui-fg-subtle mt-1">
          Simpan kurir dan nomor resi agar pelanggan bisa melacak pesanannya.
        </Text>
      </div>

      <div className="flex flex-col gap-y-4 px-6 py-4">
        {isPending ? (
          <Text size="small" className="text-ui-fg-subtle">
            Memuat data resi...
          </Text>
        ) : current?.tracking?.trackingNumber ? (
          <div className="bg-ui-bg-subtle rounded-lg px-4 py-3">
            <Text size="small" className="text-ui-fg-subtle">
              Resi saat ini
            </Text>
            <div className="mt-1 flex items-center justify-between gap-x-3">
              <Text size="small" weight="plus">
                {current.tracking.courierName || current.tracking.courierCode} ·{" "}
                {current.tracking.trackingNumber}
              </Text>
              <Button
                size="small"
                variant="secondary"
                type="button"
                onClick={handleCopy}
              >
                {copied ? "Tersalin" : "Salin"}
              </Button>
            </div>
            {trackingUrl && (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noreferrer"
                className="text-ui-fg-interactive mt-2 inline-block text-xs underline"
              >
                Lacak di web kurir
              </a>
            )}
          </div>
        ) : (
          <Text size="small" className="text-ui-fg-subtle">
            Belum ada resi tersimpan untuk pesanan ini.
          </Text>
        )}

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="tracking-courier" size="small" weight="plus">
            Kurir
          </Label>
          <Select value={courierCode} onValueChange={setCourierCode}>
            <Select.Trigger id="tracking-courier">
              <Select.Value placeholder="Pilih kurir" />
            </Select.Trigger>
            <Select.Content>
              {COURIER_DEFINITIONS.map((courier) => (
                <Select.Item key={courier.code} value={courier.code}>
                  {courier.name}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="tracking-number" size="small" weight="plus">
            Nomor Resi
          </Label>
          <Input
            id="tracking-number"
            value={trackingNumber}
            onChange={(event) => setTrackingNumber(event.target.value)}
            placeholder="cth. JNE0123456789"
          />
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="tracking-service" size="small" weight="plus">
            Layanan (opsional)
          </Label>
          <Input
            id="tracking-service"
            value={service}
            onChange={(event) => setService(event.target.value)}
            placeholder="cth. REG"
          />
        </div>

        <div>
          <Button
            size="small"
            variant="primary"
            type="button"
            isLoading={saveMutation.isPending}
            onClick={handleSave}
          >
            Simpan Resi
          </Button>
        </div>
      </div>

      <Toaster />
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.before",
})

export default OrderTrackingWidget
