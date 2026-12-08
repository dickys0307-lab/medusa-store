/**
 * Single source of truth for the order tracking feature (nomor resi + kurir).
 *
 * Medusa can store shipping/tracking data in a few different places depending
 * on how the fulfilment was created (order metadata, fulfilment data from the
 * RajaOngkir quote, or fulfilment labels). Every lookup and every tracking-URL
 * build lives here so routes, admin widgets and the storefront never end up
 * duplicating key names or courier URL logic.
 *
 * Customer-facing `tracking_url` from Medusa (e.g. set manually by an admin)
 * always wins; the courier registry below only provides a best-effort fallback.
 */

export interface CourierDefinition {
  /** Canonical lowercase code stored on the order (e.g. "jne"). */
  code: string
  /** Human readable courier / service name. */
  name: string
  /** Alternative spellings / codes we normalise into `code`. */
  aliases: string[]
  /**
   * Best-effort official tracking URL builder. Used only as a fallback when the
   * order / fulfilment does not already carry an explicit `tracking_url`.
   */
  trackingUrl?: (awb: string) => string
}

export const COURIER_DEFINITIONS: CourierDefinition[] = [
  {
    code: "jne",
    name: "JNE",
    aliases: ["jne express"],
    trackingUrl: (awb) => `https://www.jne.co.id/id/tracking/trace/${awb}`,
  },
  {
    code: "jnt",
    name: "J&T Express",
    aliases: ["j&t", "j&t express", "jet", "jnt express"],
    trackingUrl: (awb) => `https://www.jet.co.id/track/${awb}`,
  },
  {
    code: "sicepat",
    name: "SiCepat Ekspres",
    aliases: ["si cepat", "si cepat ekspres", "sce"],
    trackingUrl: (awb) => `https://www.sicepat.com/tracking?awb=${awb}`,
  },
  {
    code: "anteraja",
    name: "AnterAja",
    aliases: ["anter aja"],
    trackingUrl: (awb) => `https://www.anteraja.id/tracking?awb=${awb}`,
  },
  {
    code: "pos",
    name: "POS Indonesia",
    aliases: ["posindonesia", "pos indonesia", "pos_indonesia"],
    trackingUrl: (awb) => `https://www.posindonesia.co.id/id/tracking?noResi=${awb}`,
  },
  {
    code: "ninja",
    name: "Ninja Xpress",
    aliases: ["ninjaxpress", "ninja xpress"],
    trackingUrl: (awb) => `https://www.ninjaxpress.co/id-id/tracking?awb=${awb}`,
  },
  {
    code: "tiki",
    name: "TIKI",
    aliases: ["tiki jne"],
    trackingUrl: (awb) => `https://tiki.id/id/track?awb=${awb}`,
  },
  {
    code: "lion",
    name: "Lion Parcel",
    aliases: ["lionparcel", "lion parcel"],
    trackingUrl: (awb) => `https://lionparcel.com/track?awb=${awb}`,
  },
  {
    code: "wahana",
    name: "Wahana / NCS",
    aliases: ["ncs"],
    trackingUrl: (awb) => `https://www.wahana.com/cek-resi?awb=${awb}`,
  },
  {
    code: "ide",
    name: "ID Express",
    aliases: ["idexpress", "id express"],
    trackingUrl: (awb) => `https://www.idexpress.com/tracking?awb=${awb}`,
  },
]

const compact = (value: string): string => value.replace(/[\s.&_-]+/g, "")

const normalizeKey = (value: unknown): string =>
  typeof value === "string" || typeof value === "number"
    ? String(value).trim().toLowerCase().replace(/\s+/g, " ")
    : ""

export const findCourier = (value?: unknown): CourierDefinition | undefined => {
  const key = normalizeKey(value)
  if (!key) {
    return undefined
  }

  const slug = compact(key)

  return COURIER_DEFINITIONS.find((courier) =>
    [courier.code, courier.name, ...courier.aliases].some((candidate) => {
      const normalized = normalizeKey(candidate)
      return normalized === key || compact(normalized) === slug
    })
  )
}

/** Normalises any courier spelling into a canonical lowercase code. */
export const normalizeCourierCode = (value?: unknown): string => {
  const courier = findCourier(value)
  if (courier) {
    return courier.code
  }

  const key = normalizeKey(value)
  return key ? compact(key) : ""
}

/** Builds the fallback official tracking URL for a courier + waybill. */
export const buildTrackingUrl = (
  courier?: unknown,
  awb?: unknown
): string => {
  const number = normalizeKey(awb)
  if (!number) {
    return ""
  }

  const courierDefinition = findCourier(courier)
  return courierDefinition?.trackingUrl?.(number) ?? ""
}

/* -------------------------------------------------------------------------- */
/* Order normalisation                                                        */
/* -------------------------------------------------------------------------- */

export interface OrderFulfillmentLabelLike {
  tracking_number?: string | null
  tracking_url?: string | null
}

export interface OrderFulfillmentLike {
  id?: string
  provider_id?: string | null
  data?: Record<string, unknown> | null
  metadata?: Record<string, unknown> | null
  labels?: OrderFulfillmentLabelLike[] | null
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
}

export interface OrderTrackingSource {
  metadata?: Record<string, unknown> | null
  fulfillments?: OrderFulfillmentLike[] | null
}

export interface ResolvedOrderTracking {
  trackingNumber: string
  courierCode: string
  courierName: string
  service: string
  trackingUrl: string
  shippedAt: string | null
  deliveredAt: string | null
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const readString = (
  record: Record<string, unknown> | null | undefined,
  keys: string[]
): string => {
  const source = asRecord(record)
  for (const key of keys) {
    const value = source[key]
    if (typeof value === "string" && value.trim()) {
      return value.trim()
    }
    if (typeof value === "number") {
      return String(value)
    }
  }
  return ""
}

const TRACKING_NUMBER_KEYS = [
  "tracking_number",
  "trackingNumber",
  "waybill",
  "awb",
  "resi",
  "no_resi",
]

const fulfillmentLabel = (
  fulfillment: OrderFulfillmentLike
): OrderFulfillmentLabelLike | undefined => {
  const labels = Array.isArray(fulfillment.labels) ? fulfillment.labels : []
  return labels.find((label) => Boolean(label?.tracking_number?.trim()))
}

const fulfillmentTrackingNumber = (
  fulfillment: OrderFulfillmentLike
): string =>
  fulfillmentLabel(fulfillment)?.tracking_number?.trim() ||
  readString(fulfillment.metadata, TRACKING_NUMBER_KEYS) ||
  readString(fulfillment.data, ["tracking_number", "trackingNumber", "waybill", "awb"])

const toIsoDate = (value: unknown): string | null => {
  if (!value) {
    return null
  }

  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const latestIsoDate = (values: unknown[]): string | null => {
  let latest: number | null = null

  for (const value of values) {
    const iso = toIsoDate(value)
    if (!iso) {
      continue
    }

    const time = new Date(iso).getTime()
    if (latest === null || time > latest) {
      latest = time
    }
  }

  return latest === null ? null : new Date(latest).toISOString()
}

/**
 * Resolves the customer-facing tracking info from an order + its fulfilments.
 * Prefers explicit `order.metadata.tracking` (written by the admin tracking
 * widget), then falls back to the RajaOngkir fulfilment quote data.
 */
export const resolveOrderTracking = (
  source: OrderTrackingSource
): ResolvedOrderTracking => {
  const orderMetadata = asRecord(source.metadata)
  const orderTracking = asRecord(orderMetadata.tracking)

  const fulfillments = Array.isArray(source.fulfillments)
    ? source.fulfillments
    : []

  const withTracking = fulfillments.filter((fulfillment) =>
    Boolean(fulfillmentTrackingNumber(fulfillment))
  )
  const primary =
    withTracking[withTracking.length - 1] ?? fulfillments[fulfillments.length - 1]

  const trackingNumber =
    readString(orderTracking, TRACKING_NUMBER_KEYS) ||
    (primary ? fulfillmentTrackingNumber(primary) : "")

  const courierRaw =
    readString(orderTracking, [
      "courier_code",
      "courierCode",
      "courier",
      "carrier",
      "shipping_provider",
    ]) || readString(primary?.data, ["courier", "courier_code", "courierName"])

  const courierCode = courierRaw ? normalizeCourierCode(courierRaw) : ""
  const courier = findCourier(courierCode)

  const courierName =
    readString(orderTracking, ["courier_name", "courierName"]) ||
    courier?.name ||
    readString(primary?.data, ["courierName"]) ||
    (courierCode ? courierCode.toUpperCase() : "")

  const service =
    readString(orderTracking, ["service", "service_name", "serviceDescription"]) ||
    readString(primary?.data, ["service", "serviceDescription"])

  const explicitUrl =
    readString(orderTracking, ["tracking_url", "trackingUrl"]) ||
    (primary ? fulfillmentLabel(primary)?.tracking_url?.trim() ?? "" : "")
  const trackingUrl =
    explicitUrl || buildTrackingUrl(courierCode, trackingNumber)

  return {
    trackingNumber,
    courierCode,
    courierName,
    service,
    trackingUrl,
    shippedAt: latestIsoDate(fulfillments.map((fulfillment) => fulfillment.shipped_at)),
    deliveredAt: latestIsoDate(
      fulfillments.map((fulfillment) => fulfillment.delivered_at)
    ),
  }
}
