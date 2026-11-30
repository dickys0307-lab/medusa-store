import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import RajaongkirFulfillmentService from "./service"

export default ModuleProvider(Modules.FULFILLMENT, {
  services: [RajaongkirFulfillmentService],
})
