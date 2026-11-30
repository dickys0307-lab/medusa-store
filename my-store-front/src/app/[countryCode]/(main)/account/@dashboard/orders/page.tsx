import { Metadata } from "next"

import OrderOverview from "@modules/account/components/order-overview"
import { notFound } from "next/navigation"
import { listOrders } from "@lib/data/orders"
import TransferRequestForm from "@modules/account/components/transfer-request-form"

export const metadata: Metadata = {
  title: "Orders",
  description: "Overview of your previous orders.",
}

export default async function Orders() {
  const orders = await listOrders().catch(() => null)

  if (!orders) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6" data-testid="orders-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">Orders</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          Your orders
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          View your previous orders and their status. You can also request an
          order transfer if an order isn&apos;t showing up here.
        </p>
      </div>

      <OrderOverview orders={orders} />

      <section className="brand-card">
        <TransferRequestForm />
      </section>
    </div>
  )
}
