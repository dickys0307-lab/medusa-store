import type {
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import {
  calculateCartWeight,
  getCartForShipping,
  toCartErrorResponse,
} from "../../../../lib/cart-shipping"
import {
  calculateShippingCost,
  DEFAULT_COURIERS,
  DEFAULT_ORIGIN_CITY_ID,
  formatZodError,
  isRajaOngkirStarter,
  normalizeNumericId,
  RajaOngkirError,
  resolveDestination,
  toHttpError,
} from "../../../../lib/rajaongkir"

const shippingOptionsSchema = z.object({
  cart_id: z.string().trim().min(1, "cart_id wajib diisi."),
  origin: z.coerce.string().optional(),
  destination: z.coerce.string().optional(),
  destination_id: z.coerce.string().optional(),
  destination_city_id: z.coerce.string().optional(),
  destination_district_id: z.coerce.string().optional(),
  destination_city: z.coerce.string().optional(),
  destination_province: z.coerce.string().optional(),
  destination_postal_code: z.coerce.string().optional(),
  destination_district: z.coerce.string().optional(),
  couriers: z.string().trim().min(1).optional(),
  origin_type: z.enum(["city", "district"]).optional(),
  destination_type: z.enum(["city", "district"]).optional(),
  weight: z.coerce.number().int().min(1).max(30000).optional(),
})

const text = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined
  }

  const normalized = value.trim()
  if (!normalized || normalized === "null" || normalized === "undefined") {
    return undefined
  }

  return normalized
}

function getCustomerId(req: MedusaRequest): string | undefined {
  return (req as MedusaStoreRequest).auth_context?.actor_id
}

async function handleShippingOptions(
  req: MedusaRequest,
  res: MedusaResponse,
  params: Record<string, unknown>
) {
  const parsed = shippingOptionsSchema.safeParse(params)
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: formatZodError(parsed.error),
    })
  }

  const body = parsed.data
  let debugPayload: Record<string, unknown> = { cart_id: body.cart_id }

  try {
    const cart = await getCartForShipping(req.scope, body.cart_id, getCustomerId(req))
    const cartWeight = calculateCartWeight(cart)
    const finalWeight = body.weight ?? cartWeight.weight
    const address = cart.shipping_address
    const metadata =
      address?.metadata && typeof address.metadata === "object"
        ? (address.metadata as Record<string, unknown>)
        : {}

    const requestedOriginId = normalizeNumericId(body.origin)
    const envOriginRaw = text(process.env.RAJAONGKIR_ORIGIN_CITY_ID)
    const envOriginId = normalizeNumericId(envOriginRaw)
    const origin = requestedOriginId ?? envOriginId ?? DEFAULT_ORIGIN_CITY_ID

    if (!requestedOriginId && text(body.origin)) {
      console.warn("[rajaongkir] ignoring invalid requested origin", {
        origin: text(body.origin),
        fallback: origin,
      })
    }

    if (!envOriginId && envOriginRaw) {
      console.warn("[rajaongkir] invalid RAJAONGKIR_ORIGIN_CITY_ID", {
        value: envOriginRaw,
        fallback: origin,
      })
    }

    if (!requestedOriginId && !envOriginId) {
      console.warn("[rajaongkir] using default origin city", {
        origin,
        note: "Set RAJAONGKIR_ORIGIN_CITY_ID in backend env to override.",
      })
    }

    const metadataId = (keys: string[]): string | undefined => {
      for (const key of keys) {
        const normalized = normalizeNumericId(metadata[key])
        if (normalized) {
          return normalized
        }
      }

      return undefined
    }

    const city = text(body.destination_city) ?? text(address?.city)
    const province = text(body.destination_province) ?? text(address?.province)
    const postalCode =
      text(body.destination_postal_code) ?? text(address?.postal_code)
    const district =
      text(body.destination_district) ??
      text(metadata.district ?? metadata.district_name)

    const starter = isRajaOngkirStarter()
    const requestedDestinationType = starter ? "city" : body.destination_type
    const cityIdSource =
      normalizeNumericId(body.destination_city_id) ??
      metadataId(["rajaongkir_city_id", "city_id", "destination_city_id"])
    const districtIdSource = starter
      ? undefined
      : normalizeNumericId(body.destination_district_id) ??
        metadataId(["rajaongkir_district_id", "district_id", "destination_district_id"])

    if (
      starter &&
      (normalizeNumericId(body.destination_district_id) ||
        metadataId(["rajaongkir_district_id", "district_id", "destination_district_id"]))
    ) {
      console.warn(
        "[rajaongkir] district ID diabaikan karena akun Starter hanya mendukung city ID"
      )
    }

    let resolved
    try {
      resolved = await resolveDestination({
        destination:
          normalizeNumericId(body.destination) ?? normalizeNumericId(body.destination_id),
        cityId: cityIdSource,
        districtId: districtIdSource,
        city,
        province,
        postalCode,
        district,
        requestedType: requestedDestinationType,
      })
    } catch (error: unknown) {
      if (error instanceof RajaOngkirError && error.kind === "validation") {
        throw new RajaOngkirError(
          "validation",
          `${error.message} (origin=${origin}, postal_code=${postalCode ?? "-"}, city=${city ?? "-"})`
        )
      }

      throw error
    }

    const requestedCouriers = body.couriers
      ? body.couriers
          .split(",")
          .map((courier) => courier.trim())
          .filter((courier) => courier.length > 0)
      : DEFAULT_COURIERS

    const originType = starter ? "city" : body.origin_type
    debugPayload = {
      cart_id: cart.id,
      origin,
      destination: resolved.destination,
      destination_source: resolved.source,
      destination_type: resolved.destinationType,
      weight: finalWeight,
      couriers: requestedCouriers,
      city: city ?? null,
      province: province ?? null,
      postal_code: postalCode ?? null,
      starter_account: starter,
    }

    console.info("[rajaongkir] shipping-options payload", debugPayload)

    const result = await calculateShippingCost({
      origin,
      destination: resolved.destination,
      weight: finalWeight,
      courier: requestedCouriers,
      originType,
      destinationType: resolved.destinationType,
    })

    console.info("[rajaongkir] shipping-options result", {
      cart_id: cart.id,
      quotes: result.quotes.length,
      errors: result.errors.length,
    })

    return res.json({
      shipping_options: result.quotes,
      errors: result.errors,
      meta: {
        cart_id: cart.id,
        origin: result.origin,
        destination: result.destination,
        destination_source: resolved.source,
        destination_type: resolved.destinationType,
        weight: result.weight,
        couriers: result.couriers,
        shippable_items: cartWeight.shippableItems,
        estimated_weight_items: cartWeight.estimatedItems,
        currency_code: "idr",
      },
    })
  } catch (error: unknown) {
    console.error("[rajaongkir] shipping-options failed", {
      ...debugPayload,
      error_kind: error instanceof RajaOngkirError ? error.kind : "unknown",
      message: error instanceof Error ? error.message : "Unknown error",
    })

    const cartError = toCartErrorResponse(error)
    if (cartError) {
      return res.status(cartError.status).json(cartError.body)
    }

    const mapped = toHttpError(error)

    return res.status(mapped.status).json(mapped.body)
  }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  return handleShippingOptions(req, res, req.query ?? {})
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  return handleShippingOptions(req, res, (req.body ?? {}) as Record<string, unknown>)
}
