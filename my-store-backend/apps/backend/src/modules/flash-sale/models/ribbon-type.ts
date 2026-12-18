import { model } from "@medusajs/framework/utils"

/**
 * A custom, admin-managed ribbon type.
 *
 * The three built-in ribbons (flash_sale / hot_sale / top_pick) live in code,
 * but admins can create extra ones from the "Flash Sale" page. Each custom
 * ribbon is stored here so it survives a refresh and can be picked from the
 * "Tipe Ribbon" dropdown on the flash sale form.
 *
 * `code` is the slug written into `flash_sale_item.type`; `label` is what the
 * admin sees; `color` is the badge tint used in the admin table.
 */
const RibbonType = model.define("ribbon_type", {
  id: model.id().primaryKey(),
  label: model.text(),
  code: model.text().unique(),
  color: model.text().default("grey"),
})

export default RibbonType
