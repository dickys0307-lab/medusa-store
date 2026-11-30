import { model } from "@medusajs/framework/utils"

/**
 * A single product/variant entry managed from the Admin "Flash Sale" page.
 *
 * `type` drives which ribbon/badge the storefront renders:
 *   - "flash_sale" requires a `sale_price` (a real Medusa price list is created
 *     so the discount is honoured through cart & checkout).
 *   - "hot_sale" / "top_pick" are ribbon-only promotions; a `sale_price` is
 *     optional and, when provided, is also applied through a price list.
 */
const FlashSaleItem = model.define("flash_sale_item", {
  id: model.id().primaryKey(),
  product_id: model.text(),
  variant_id: model.text().nullable(),
  product_title: model.text().nullable(),
  variant_title: model.text().nullable(),
  // Ribbon label override; when empty the storefront uses a preset per type.
  title: model.text().nullable(),
  type: model.text().default("flash_sale"),
  status: model.text().default("active"),
  currency_code: model.text().default("idr"),
  sale_price: model.number().nullable(),
  original_price: model.number().nullable(),
  discount_percent: model.number().nullable(),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
  price_list_id: model.text().nullable(),
})

export default FlashSaleItem
