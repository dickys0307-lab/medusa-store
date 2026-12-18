import { retrieveOrder } from "@lib/data/orders"
import { retrieveCustomer } from "@lib/data/customer"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import { format } from "@lib/i18n"
import { getServerTranslations } from "@lib/i18n/server"

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)
  const { t } = await getServerTranslations()

  if (!order) {
    return {
      title: t.account.orders,
      description: t.account.metaOrderDetailDescription,
    }
  }

  return {
    title: format(t.order.orderHeading, { id: order.display_id }),
    description: t.account.metaOrderDetailDescription,
  }
}

export default async function OrderDetailPage(props: Props) {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

  if (!order) {
    // Slot may be evaluated even when the layout hides it; avoid 404 for guests.
    const customer = await retrieveCustomer().catch(() => null)
    if (!customer) {
      return null
    }
    notFound()
  }

  return <OrderDetailsTemplate order={order} />
}
