import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { MAX_SHIPPING_WEIGHT_GRAMS } from "./rajaongkir"

export type CartShippingErrorCode =
  | "cart_not_found"
  | "cart_forbidden"
  | "no_shippable_items"
  | "invalid_weight"

export class CartShippingError extends Error {
  readonly code: CartShippingErrorCode

  constructor(code: CartShippingErrorCode, message: string) {
    super(message)
    this.name = "CartShippingError"
    this.code = code
  }
}

export interface CartShippingItem {
  id?: string
  quantity?: unknown
  metadata?: unknown
  requires_shipping?: boolean | null
  variant_id?: string | null
  variant?: {
    id?: string
    weight?: number | string | null
  } | null
}

export interface CartForShipping {
  id: string
  customer_id?: string | null
  shipping_address?: {
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
    metadata?: Record<string, unknown> | null
  } | null
  items?: CartShippingItem[] | null
}

export interface CartWeightResult {
  weight: number
  shippableItems: number
  estimatedItems: string[]
}

interface CartQuery {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data?: CartForShipping[] }>
}

const DEFAULT_ITEM_WEIGHT_GRAMS = 1000
const MAX_ITEM_QUANTITY = 999

const toPositiveNumber = (value: unknown): number | undefined => {
  const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : Number.NaN

  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

export async function getCartForShipping(
  scope: MedusaRequest["scope"],
  cartId: string,
  customerId?: string
): Promise<CartForShipping> {
  const query = scope.resolve<CartQuery>(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "customer_id",
      "shipping_address.id",
      "shipping_address.city",
      "shipping_address.province",
      "shipping_address.postal_code",
      "shipping_address.country_code",
      "shipping_address.metadata",
      "items.id",
      "items.quantity",
      "items.metadata",
      "items.requires_shipping",
      "items.variant_id",
      "items.variant.id",
      "items.variant.weight",
    ],
    filters: { id: cartId },
  })

  const cart = data?.[0]
  if (!cart) {
    throw new CartShippingError("cart_not_found", "Keranjang tidak ditemukan.")
  }

  if (cart.customer_id && customerId && cart.customer_id !== customerId) {
    throw new CartShippingError("cart_forbidden", "Keranjang ini tidak dimiliki oleh akun Anda.")
  }

  return cart
}

export function calculateCartWeight(cart: CartForShipping): CartWeightResult {
  const items = Array.isArray(cart.items) ? cart.items : []
  const estimatedItems: string[] = []
  let weight = 0
  let shippableItems = 0

  for (const item of items) {
    if (item.requires_shipping === false) {
      continue
    }

    const quantity = Math.min(Math.round(toPositiveNumber(item.quantity) ?? 1), MAX_ITEM_QUANTITY)
    const metadata =
      typeof item.metadata === "object" && item.metadata !== null
        ? (item.metadata as Record<string, unknown>)
        : {}

    const variantWeight = toPositiveNumber(item.variant?.weight)
    const metadataWeight = toPositiveNumber(
      metadata.weight_grams ?? metadata.berat_gram ?? metadata.weight ?? metadata.berat
    )
    const itemWeight = variantWeight ?? metadataWeight ?? DEFAULT_ITEM_WEIGHT_GRAMS

    if (!variantWeight && !metadataWeight) {
      estimatedItems.push(item.id ?? "unknown")
    }

    weight += itemWeight * quantity
    shippableItems += 1
  }

  if (shippableItems === 0) {
    throw new CartShippingError(
      "no_shippable_items",
      "Keranjang tidak memiliki produk yang perlu dikirim."
    )
  }

  if (!Number.isFinite(weight) || weight > MAX_SHIPPING_WEIGHT_GRAMS) {
    throw new CartShippingError(
      "invalid_weight",
      `Total berat melebihi batas ${MAX_SHIPPING_WEIGHT_GRAMS / 1000} kg. Silakan bagi menjadi beberapa pengiriman.`
    )
  }

  return {
    weight: Math.round(weight),
    shippableItems,
    estimatedItems,
  }
}

export function toCartErrorResponse(error: unknown):
  | {
      status: number
      body: {
        code: CartShippingErrorCode
        message: string
      }
    }
  | undefined {
  if (!(error instanceof CartShippingError)) {
    return undefined
  }

  const status =
    error.code === "cart_not_found" ? 404 : error.code === "cart_forbidden" ? 403 : 400

  return {
    status,
    body: {
      code: error.code,
      message: error.message,
    },
  }
}
