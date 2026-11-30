"use client"

import OrderCard from "../order-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

const OrderOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders?.length) {
    return (
      <div className="flex w-full flex-col gap-4" data-testid="orders-container">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </div>
    )
  }

  return (
    <div
      className="brand-card flex w-full flex-col items-start gap-4"
      data-testid="no-orders-container"
    >
      <span className="brand-badge-gold">No orders yet</span>
      <div>
        <h2 className="text-xl font-semibold text-[#0F3B59]">
          Nothing to see here
        </h2>
        <p className="mt-1 text-sm text-[#5B7080]">
          You don&apos;t have any orders yet — let&apos;s change that.
        </p>
      </div>
      <LocalizedClientLink
        href="/store"
        prefetch
        className="brand-button-primary"
        data-testid="continue-shopping-button"
      >
        Continue shopping
      </LocalizedClientLink>
    </div>
  )
}

export default OrderOverview
