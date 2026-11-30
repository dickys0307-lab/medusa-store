import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { FLASH_SALE_MODULE } from "../../../../modules/flash-sale"
import FlashSaleModuleService from "../../../../modules/flash-sale/service"
import {
  createFlashSalePriceList,
  deleteFlashSalePriceList,
} from "../../../../modules/flash-sale/pricing"
import {
  FlashSaleBody,
  normalizeRibbonType,
  normalizeStatus,
  toDate,
  toNumber,
} from "../../../../modules/flash-sale/helpers"

/**
 * PATCH /admin/flash-sale/:id
 * Updates a ribbon entry. The managed price list is recreated whenever anything
 * that affects pricing (price, variant, schedule, status) changes, keeping the
 * storefront price and the checkout price perfectly in sync.
 */
export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const body = req.body as FlashSaleBody

  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const existing = await service.retrieveFlashSaleItem(id)
  if (!existing) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Item flash sale tidak ditemukan."
    )
  }

  const type = body.type !== undefined ? normalizeRibbonType(body.type) : existing.type
  const status =
    body.status !== undefined ? normalizeStatus(body.status) : existing.status
  const variantId =
    body.variant_id !== undefined ? body.variant_id?.trim() || null : existing.variant_id
  const salePrice =
    body.sale_price !== undefined ? toNumber(body.sale_price) : existing.sale_price
  const startsAt =
    body.starts_at !== undefined ? toDate(body.starts_at) : existing.starts_at
  const endsAt = body.ends_at !== undefined ? toDate(body.ends_at) : existing.ends_at

  if (type === "flash_sale" && (!variantId || !salePrice)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Flash Sale membutuhkan varian dan harga flash sale."
    )
  }

  // Rebuild the price list from scratch so no stale price lingers.
  await deleteFlashSalePriceList(req.scope, existing.price_list_id)

  let priceListId: string | null = null
  if (salePrice && variantId) {
    priceListId = await createFlashSalePriceList(req.scope, {
      variant_id: variantId,
      amount: salePrice,
      title: `Flash Sale — ${
        body.product_title || existing.product_title || existing.product_id
      }`,
      status: status === "active" ? "active" : "draft",
      starts_at: startsAt ? startsAt.toISOString() : null,
      ends_at: endsAt ? endsAt.toISOString() : null,
    })
  }

  const [item] = await service.updateFlashSaleItems([
    {
      id,
      type,
      status,
      variant_id: variantId,
      sale_price: salePrice,
      original_price:
        body.original_price !== undefined
          ? toNumber(body.original_price)
          : existing.original_price,
      discount_percent:
        body.discount_percent !== undefined
          ? toNumber(body.discount_percent)
          : existing.discount_percent,
      title: body.title !== undefined ? body.title : existing.title,
      starts_at: startsAt,
      ends_at: endsAt,
      price_list_id: priceListId,
    },
  ])

  res.json({ item })
}

/**
 * DELETE /admin/flash-sale/:id
 * Removes the entry and its managed price list.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const existing = await service.retrieveFlashSaleItem(id)
  if (!existing) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Item flash sale tidak ditemukan."
    )
  }

  await deleteFlashSalePriceList(req.scope, existing.price_list_id)
  await service.deleteFlashSaleItems(id)

  res.json({ id, object: "flash_sale_item", deleted: true })
}
