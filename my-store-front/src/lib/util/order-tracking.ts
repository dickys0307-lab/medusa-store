/**
 * Shared, presentation-only helpers for the customer tracking panel.
 *
 * The heavy lifting (reading the resi out of the order / fulfilment labels and
 * talking to RajaOngkir) happens server-side; the storefront only needs to
 * format what the `/store/orders/:id/tracking` proxy returns. Keeping the
 * courier labels + date formatting here means the panel never re-implements it.
 */

export type TrackingManifest = {
  date: string
  description: string
  location: string
}

export type OrderTrackingResult = {
  /** Whether a resi/waybill exists on the order at all. */
  available: boolean
  tracking_number: string | null
  courier_code: string | null
  courier_name: string | null
  service: string | null
  /** Official courier tracking URL (fallback when live API is unavailable). */
  tracking_url: string | null
  /** Latest live status text from the courier, when available. */
  status: string | null
  delivered: boolean
  manifests: TrackingManifest[]
  /** Whether the manifests came from a live RajaOngkir lookup. */
  tracked: boolean
  /** Friendly explanatory message (empty resi / delay / unsupported). */
  message: string | null
}

export const EMPTY_ORDER_TRACKING: OrderTrackingResult = {
  available: false,
  tracking_number: null,
  courier_code: null,
  courier_name: null,
  service: null,
  tracking_url: null,
  status: null,
  delivered: false,
  manifests: [],
  tracked: false,
  message: null,
}

export const COURIER_LABELS: Record<string, string> = {
  jne: "JNE",
  jnt: "J&T Express",
  sicepat: "SiCepat Ekspres",
  anteraja: "AnterAja",
  pos: "POS Indonesia",
  ninja: "Ninja Xpress",
  tiki: "TIKI",
  lion: "Lion Parcel",
  wahana: "Wahana / NCS",
  ide: "ID Express",
}

export const getCourierLabel = (
  code?: string | null,
  fallbackName?: string | null
): string => {
  if (fallbackName && fallbackName.trim()) {
    return fallbackName.trim()
  }

  const key = (code ?? "").trim().toLowerCase()
  if (!key) {
    return "Kurir"
  }

  return COURIER_LABELS[key] ?? key.toUpperCase()
}

/** Formats a manifest timestamp as e.g. "3 Des 2026, 14:05". */
export const formatTrackingDate = (value?: string | null): string => {
  if (!value) {
    return ""
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}
