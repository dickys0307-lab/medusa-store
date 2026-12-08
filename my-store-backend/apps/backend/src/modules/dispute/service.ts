import { MedusaService } from "@medusajs/framework/utils"

import { OrderDispute } from "./models"

/**
 * Persistence layer for customer complaints / returns / refunds / COD disputes.
 * Orchestration (order validation, refund rules, notification emails) lives in
 * the API routes + `./helpers` so it can resolve the shared Medusa services.
 */
class DisputeModuleService extends MedusaService({
  OrderDispute,
}) {}

export default DisputeModuleService
