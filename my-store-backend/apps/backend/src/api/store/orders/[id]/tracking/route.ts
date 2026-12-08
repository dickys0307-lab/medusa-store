import type {
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import {
  resolveOrderTracking,
  type OrderTrackingSource,
} from "../../../../../lib/order-tracking"
import { RajaOngkirError, trackWaybill } from "../../../../../lib/rajaongkir"

interface TrackingOrderRow extends OrderTrackingSource {
  id: string
  customer_id?: string | null
}

interface QueryGraph {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data?: TrackingOrderRow[] }>
}

const CORE_FIELDS = [
  "id",
  "customer_id",
  "display_id",
  "metadata",
  "fulfillments.id",
  "fulfillments.provider_id",
  "fulfillments.data",
  "fulfillments.metadata",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
]

// The fulfilment module's `labels` relation holds the tracking number created
// by the built-in admin fulfilment flow. It is requested separately so a graph
// that cannot expand the relation still returns the rest of the order.
const LABEL_FIELDS = [
  "fulfillments.labels.id",
  "fulfillments.labels.tracking_number",
  "fulfillments.labels.tracking_url",
]

const friendlyTrackingMessage = (error: unknown): string => {
  if (error instanceof RajaOngkirError) {
    switch (error.kind) {
      case "config":
      case "unsupported":
        return "Pelacakan otomatis belum tersedia untuk pengiriman ini. Gunakan tombol lacak di web kurir."
      case "timeout":
      case "request":
      case "upstream":
      case "invalid_response":
        return "Status pelacakan belum bisa diambil saat ini. Coba lagi beberapa saat atau lacak lewat web kurir."
      case "validation":
        return error.message
    }
  }

  return "Status pelacakan belum tersedia saat ini."
}

async function loadOrder(
  query: QueryGraph,
  id: string
): Promise<TrackingOrderRow | undefined> {
  try {
    const { data } = await query.graph({
      entity: "order",
      fields: [...CORE_FIELDS, ...LABEL_FIELDS],
      filters: { id },
    })
    return data?.[0]
  } catch {
    const { data } = await query.graph({
      entity: "order",
      fields: CORE_FIELDS,
      filters: { id },
    })
    return data?.[0]
  }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const customerId = (req as MedusaStoreRequest).auth_context?.actor_id

  if (!customerId) {
    return res.status(401).json({
      code: "unauthorized",
      message: "Silakan masuk untuk melihat pelacakan pesanan.",
    })
  }

  const query = req.scope.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)
  const order = await loadOrder(query, id)

  if (!order) {
    return res.status(404).json({
      code: "order_not_found",
      message: "Pesanan tidak ditemukan.",
    })
  }

  if (order.customer_id && order.customer_id !== customerId) {
    return res.status(403).json({
      code: "order_forbidden",
      message: "Pesanan ini bukan milik akun Anda.",
    })
  }

  const info = resolveOrderTracking(order)

  const base = {
    available: Boolean(info.trackingNumber),
    tracking_number: info.trackingNumber || null,
    courier_code: info.courierCode || null,
    courier_name: info.courierName || null,
    service: info.service || null,
    tracking_url: info.trackingUrl || null,
  }

  if (!info.trackingNumber) {
    return res.json({
      ...base,
      tracked: false,
      status: null,
      delivered: Boolean(info.deliveredAt),
      manifests: [],
      message: "Nomor resi belum tersedia. Resi akan tampil begitu pesanan dikirim.",
    })
  }

  try {
    const live = await trackWaybill({
      awb: info.trackingNumber,
      courier: info.courierCode,
    })

    return res.json({
      ...base,
      tracked: true,
      status: live.status || null,
      delivered: live.delivered || Boolean(info.deliveredAt),
      manifests: live.manifests,
      message: live.manifests.length === 0
        ? "Resi sudah terdaftar, namun belum ada riwayat perjalanan dari kurir."
        : null,
    })
  } catch (error: unknown) {
    console.warn("[tracking] live lookup failed", {
      order_id: id,
      courier: info.courierCode,
      error_kind: error instanceof RajaOngkirError ? error.kind : "unknown",
      message: error instanceof Error ? error.message : "Unknown error",
    })

    return res.json({
      ...base,
      tracked: false,
      status: null,
      delivered: Boolean(info.deliveredAt),
      manifests: [],
      message: friendlyTrackingMessage(error),
    })
  }
}
