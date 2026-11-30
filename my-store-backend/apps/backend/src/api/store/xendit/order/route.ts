import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sessionId =
    typeof req.query.session_id === "string" ? req.query.session_id : ""

  if (!sessionId) {
    return res.json({ order_id: null })
  }

  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

    const { data: sessions } = await query.graph({
      entity: "payment_session",
      fields: ["id", "payment_collection_id"],
      filters: { id: sessionId },
    })

    const paymentCollectionId = sessions?.[0]?.payment_collection_id

    if (!paymentCollectionId) {
      return res.json({ order_id: null })
    }

    const { data: cartPaymentCollections } = await query.graph({
      entity: "cart_payment_collection",
      fields: ["cart_id"],
      filters: { payment_collection_id: paymentCollectionId },
    })

    const cartId = cartPaymentCollections?.[0]?.cart_id

    if (!cartId) {
      return res.json({ order_id: null })
    }

    const { data: orderCarts } = await query.graph({
      entity: "order_cart",
      fields: ["order_id"],
      filters: { cart_id: cartId },
    })

    const orderId = orderCarts?.[0]?.order_id ?? null

    return res.json({ order_id: orderId })
  } catch {
    return res.json({ order_id: null })
  }
}
