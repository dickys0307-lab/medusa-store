import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { MEMBERSHIP_MODULE } from "../../../../modules/membership"
import MembershipModuleService from "../../../../modules/membership/service"

type CustomerRow = {
  id: string
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
}

/**
 * GET /admin/membership/members
 * Lists memberships (newest first) enriched with the customer's contact
 * details, so admins can review pending payments and active VIPs.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const memberships = await service.listCustomerMemberships(
    {},
    { order: { created_at: "DESC" }, take: 200 }
  )

  const customerIds = [
    ...new Set(memberships.map((item) => item.customer_id).filter(Boolean)),
  ] as string[]

  let customers: CustomerRow[] = []

  if (customerIds.length > 0) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "first_name", "last_name", "phone"],
      filters: { id: customerIds },
    })
    customers = (data ?? []) as CustomerRow[]
  }

  const members = memberships.map((membership) => ({
    ...membership,
    customer:
      customers.find((customer) => customer.id === membership.customer_id) ??
      null,
  }))

  res.json({ members, count: members.length })
}
