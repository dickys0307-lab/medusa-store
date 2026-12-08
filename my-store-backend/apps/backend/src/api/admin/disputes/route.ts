import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { DISPUTE_MODULE } from "../../../modules/dispute"
import DisputeModuleService from "../../../modules/dispute/service"
import {
  DISPUTE_STATUSES,
  DISPUTE_TYPES,
} from "../../../modules/dispute/helpers"

/**
 * GET /admin/disputes
 * Lists customer disputes (returns / refunds / complaints / COD) newest first.
 *
 * Optional query params:
 *   ?status=submitted|under_review|approved|...   ?type=return|refund|...
 *   ?cod=true|false                               ?limit=100
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DisputeModuleService>(DISPUTE_MODULE)

  const filters: Record<string, unknown> = {}

  const status =
    typeof req.query?.status === "string" ? req.query.status.trim() : ""
  if (status && (DISPUTE_STATUSES as readonly string[]).includes(status)) {
    filters.status = status
  }

  const type = typeof req.query?.type === "string" ? req.query.type.trim() : ""
  if (type && (DISPUTE_TYPES as readonly string[]).includes(type)) {
    filters.type = type
  }

  const cod = typeof req.query?.cod === "string" ? req.query.cod.trim() : ""
  if (cod === "true") {
    filters.is_cod = true
  } else if (cod === "false") {
    filters.is_cod = false
  }

  const requestedLimit = Number(req.query?.limit)
  const take = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 200)
    : 100

  const disputes = await service.listOrderDisputes(filters, {
    order: { created_at: "DESC" },
    take,
  })

  res.json({ disputes, count: disputes.length })
}
