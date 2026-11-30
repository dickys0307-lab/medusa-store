import { MedusaService } from "@medusajs/framework/utils"
import FlashSaleItem from "./models/flash-sale-item"

class FlashSaleModuleService extends MedusaService({
  FlashSaleItem,
}) {}

export default FlashSaleModuleService
