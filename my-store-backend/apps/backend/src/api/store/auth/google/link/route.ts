import type {
  MedusaStoreRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { setAuthAppMetadataWorkflow } from "@medusajs/medusa/core-flows"

export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  const authContext = req.auth_context

  if (
    !authContext?.auth_identity_id ||
    authContext.auth_provider !== "google" ||
    authContext.actor_type !== "customer"
  ) {
    return res.status(401).json({ message: "Invalid Google authentication." })
  }

  if (authContext.actor_id) {
    return res.json({
      success: true,
      customer_id: authContext.actor_id,
    })
  }

  const emailValue = authContext.user_metadata?.email
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : ""

  if (!email) {
    return res.status(401).json({ message: "Google email is unavailable." })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "email"],
    filters: { email },
  })

  const customer = customers?.[0]

  if (!customer) {
    return res.status(404).json({
      message: "No existing customer matches this Google email.",
    })
  }

  await setAuthAppMetadataWorkflow(req.scope).run({
    input: {
      authIdentityId: authContext.auth_identity_id,
      actorType: "customer",
      value: customer.id,
    },
  })

  return res.json({
    success: true,
    customer_id: customer.id,
  })
}
