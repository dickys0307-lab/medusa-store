import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

import {
  buildTrackingUrl,
  findCourier,
  normalizeCourierCode,
  resolveOrderTracking,
  type OrderTrackingSource,
} from "../../../../../lib/order-tracking"

interface OrderService {
  updateOrders: (
    data: Array<{ id: string; metadata: Record<string, unknown> }>
  ) => Promise<unknown>
}

interface QueryGraph {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data?: Array<OrderTrackingSource & { id: string }> }>
}

const trackingSchema = z.object({
  tracking_number: z
    .string()
    .trim()
    .min(3, "Nomor resi minimal 3 karakter.")
    .max(64, "Nomor resi maksimal 64 karakter."),
  courier_code: z.string().trim().min(1, "Kurir wajib dipilih.").max(32),
  courier_name: z.string().trim().max(64).optional(),
  service: z.string().trim().max(64).optional(),
  tracking_url: z
    .union([z.string().trim().url("URL pelacakan tidak valid."), z.literal("")])
    .optional(),
})

const ORDER_FIELDS = [
  "id",
  "metadata",
  "fulfillments.id",
  "fulfillments.data",
  "fulfillments.metadata",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
]

// The fulfilment module's `labels` relation carries any tracking number created
// by the built-in admin fulfilment flow. Requested separately so a graph that
// cannot expand the relation still returns the rest of the order.
const LABEL_FIELDS = [
  "fulfillments.labels.id",
  "fulfillments.labels.tracking_number",
  "fulfillments.labels.tracking_url",
]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

async function loadOrder(
  query: QueryGraph,
  id: string
): Promise<(OrderTrackingSource & { id: string }) | undefined> {
  try {
    const { data } = await query.graph({
      entity: "order",
      fields: [...ORDER_FIELDS, ...LABEL_FIELDS],
      filters: { id },
    })
    return data?.[0]
  } catch {
    const { data } = await query.graph({
      entity: "order",
      fields: ORDER_FIELDS,
      filters: { id },
    })
    return data?.[0]
  }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const query = req.scope.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)
  const order = await loadOrder(query, id)

  if (!order) {
    return res.status(404).json({
      code: "order_not_found",
      message: "Pesanan tidak ditemukan.",
    })
  }

  return res.json({ tracking: resolveOrderTracking(order) })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const parsed = trackingSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: parsed.error.issues.map((issue) => issue.message).join("; "),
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

  const courierCode =
    normalizeCourierCode(parsed.data.courier_code) ||
    parsed.data.courier_code.trim().toLowerCase()
  const courier = findCourier(courierCode)
  const trackingUrl =
    parsed.data.tracking_url ||
    buildTrackingUrl(courierCode, parsed.data.tracking_number)

  const tracking = {
    tracking_number: parsed.data.tracking_number,
    courier_code: courierCode,
    courier_name:
      parsed.data.courier_name || courier?.name || courierCode.toUpperCase(),
    service: parsed.data.service || null,
    tracking_url: trackingUrl || null,
    updated_at: new Date().toISOString(),
  }

  const existingMetadata = isRecord(order.metadata) ? order.metadata : {}
  const orderService = req.scope.resolve<OrderService>(Modules.ORDER)

  await orderService.updateOrders([
    {
      id,
      metadata: { ...existingMetadata, tracking },
    },
  ])

  return res.json({ order_id: id, tracking })
}
