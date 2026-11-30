import { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export type AuthCustomer = {
  id: string
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
}

/** The authenticated customer id, or `null` for an anonymous request. */
export const getCustomerId = (req: MedusaRequest): string | null =>
  (req.auth_context?.actor_id as string | undefined) ?? null

/** Resolves the authenticated customer's profile for payment metadata. */
export const resolveCustomer = async (
  req: MedusaRequest
): Promise<AuthCustomer | null> => {
  const id = getCustomerId(req)

  if (!id) {
    return null
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "email", "first_name", "last_name", "phone"],
    filters: { id },
  })

  const customer = data?.[0]

  if (!customer) {
    return null
  }

  return {
    id: customer.id,
    email: customer.email,
    first_name: customer.first_name,
    last_name: customer.last_name,
    phone: customer.phone,
  }
}
