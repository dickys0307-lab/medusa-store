import { Metadata } from "next"

import OrderOverview from "@modules/account/components/order-overview"
import { listOrders } from "@lib/data/orders"
import { retrieveCustomer } from "@lib/data/customer"
import TransferRequestForm from "@modules/account/components/transfer-request-form"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaOrdersTitle,
    description: t.account.metaOrdersDescription,
  }
}

export default async function Orders() {
  const orders = await listOrders().catch(() => null)

  if (!orders) {
    // Unauthenticated deep link: let the layout show the @login slot instead.
    const customer = await retrieveCustomer().catch(() => null)
    if (!customer) {
      return null
    }
    // Authenticated but fetch failed: render an empty state rather than 404.
    const { t } = await getServerTranslations()
    return (
      <div className="flex flex-col gap-6" data-testid="orders-page-wrapper">
        <div className="flex flex-col gap-y-2">
          <span className="brand-eyebrow">{t.account.orders}</span>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
            {t.account.yourOrders}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
            {t.account.ordersPageHint}
          </p>
        </div>
        <OrderOverview orders={[]} />
      </div>
    )
  }

  const { t } = await getServerTranslations()

  return (
    <div className="flex flex-col gap-6" data-testid="orders-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">{t.account.orders}</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          {t.account.yourOrders}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          {t.account.ordersPageHint}
        </p>
      </div>

      <OrderOverview orders={orders} />

      <section className="brand-card">
        <TransferRequestForm />
      </section>
    </div>
  )
}
