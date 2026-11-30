import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { FLASH_SALE_MODULE } from "../../../modules/flash-sale"
import FlashSaleModuleService from "../../../modules/flash-sale/service"

/**
 * GET /store/flash-sale
 * Public endpoint consumed by the storefront. Returns only the ribbon entries
 * that are currently live (status "active" and inside their schedule window).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const records = await service.listFlashSaleItems(
    { status: "active" },
    { take: 200, order: { created_at: "DESC" } }
  )

  const now = Date.now()

  const items = records
    .filter((item) => {
      const startsOk = !item.starts_at || new Date(item.starts_at).getTime() <= now
      const endsOk = !item.ends_at || new Date(item.ends_at).getTime() >= now
      return startsOk && endsOk
    })
    .map((item) => ({
      id: item.id,
      product_id: item.product_id,
      variant_id: item.variant_id,
      title: item.title,
      type: item.type,
      sale_price: item.sale_price,
      original_price: item.original_price,
      discount_percent: item.discount_percent,
      status: item.status,
      starts_at: item.starts_at,
      ends_at: item.ends_at,
    }))

  res.json({ items, count: items.length })
}
