import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { FLASH_SALE_MODULE } from "../../../modules/flash-sale"
import FlashSaleModuleService from "../../../modules/flash-sale/service"
import { createFlashSalePriceList } from "../../../modules/flash-sale/pricing"
import {
  FlashSaleBody,
  normalizeRibbonType,
  normalizeStatus,
  toDate,
  toNumber,
} from "../../../modules/flash-sale/helpers"

/**
 * GET /admin/flash-sale
 * Returns every flash sale / ribbon entry, newest first.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const items = await service.listFlashSaleItems(
    {},
    { take: 200, order: { created_at: "DESC" } }
  )

  res.json({ items, count: items.length })
}

/**
 * POST /admin/flash-sale
 * Creates a ribbon entry. When a `sale_price` + `variant_id` are provided a
 * native Medusa "sale" price list is created so the discount is honoured all
 * the way through the cart and checkout.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as FlashSaleBody

  const productId = body.product_id?.trim()
  const variantId = body.variant_id?.trim() || null
  const type = normalizeRibbonType(body.type)
  const status = normalizeStatus(body.status)
  const salePrice = toNumber(body.sale_price)
  const startsAt = toDate(body.starts_at)
  const endsAt = toDate(body.ends_at)

  if (!productId) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "product_id wajib diisi.")
  }

  if (type === "flash_sale" && !variantId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Pilih varian terlebih dahulu untuk tipe Flash Sale."
    )
  }

  if (type === "flash_sale" && !salePrice) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Harga flash sale wajib diisi untuk tipe Flash Sale."
    )
  }

  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  let priceListId: string | null = null
  if (salePrice && variantId) {
    priceListId = await createFlashSalePriceList(req.scope, {
      variant_id: variantId,
      amount: salePrice,
      title: `Flash Sale — ${body.product_title || productId}`,
      status: status === "active" ? "active" : "draft",
      starts_at: startsAt ? startsAt.toISOString() : null,
      ends_at: endsAt ? endsAt.toISOString() : null,
    })
  }

  const [item] = await service.createFlashSaleItems([
    {
      product_id: productId,
      variant_id: variantId,
      product_title: body.product_title ?? null,
      variant_title: body.variant_title ?? null,
      title: body.title ?? null,
      type,
      status,
      currency_code: "idr",
      sale_price: salePrice,
      original_price: toNumber(body.original_price),
      discount_percent: toNumber(body.discount_percent),
      starts_at: startsAt,
      ends_at: endsAt,
      price_list_id: priceListId,
    },
  ])

  res.status(201).json({ item })
}
