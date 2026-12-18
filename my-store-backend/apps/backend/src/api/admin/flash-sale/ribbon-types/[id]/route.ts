import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { FLASH_SALE_MODULE } from "../../../../../modules/flash-sale"
import FlashSaleModuleService from "../../../../../modules/flash-sale/service"

/**
 * DELETE /admin/flash-sale/ribbon-types/:id
 * Removes a custom ribbon type. Existing flash sale entries that already use the
 * code keep it — the storefront simply falls back until the code is recreated.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const existing = await service.retrieveRibbonType(id)
  if (!existing) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Tipe ribbon tidak ditemukan."
    )
  }

  await service.deleteRibbonTypes(id)

  res.json({ id, object: "ribbon_type", deleted: true })
}
