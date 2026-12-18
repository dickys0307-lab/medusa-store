import { Metadata } from "next"

import Overview from "@modules/account/components/overview"
import { retrieveCustomer } from "@lib/data/customer"
import { listOrders } from "@lib/data/orders"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaAccountTitle,
    description: t.account.metaAccountDescription,
  }
}

export default async function OverviewTemplate() {
  const [customer, orders] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listOrders().catch(() => null),
  ])

  // When the user is not authenticated the layout renders the login slot;
  // returning null avoids a notFound() from this parallel slot on deep links.
  if (!customer) {
    return null
  }

  return <Overview customer={customer} orders={orders} />
}
