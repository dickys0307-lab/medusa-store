import { MedusaService } from "@medusajs/framework/utils"
import FlashSaleItem from "./models/flash-sale-item"
import RibbonType from "./models/ribbon-type"

class FlashSaleModuleService extends MedusaService({
  FlashSaleItem,
  RibbonType,
}) {}

export default FlashSaleModuleService
