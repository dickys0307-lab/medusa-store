"use client"

import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import OrderStatusBadge from "@modules/common/components/order-status-badge"
import OrderTimeline from "@modules/common/components/order-timeline"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import OrderDisputes from "@modules/order/components/order-disputes"
import OrderReviews from "@modules/order/components/order-reviews"
import OrderSummary from "@modules/order/components/order-summary"
import OrderTracking from "@modules/order/components/order-tracking"
import OrderCancel from "@modules/order/components/order-cancel"
import ShippingDetails from "@modules/order/components/shipping-details"
import PaymentDetails from "@modules/order/components/payment-details"
import {
  formatOrderDateTime,
  getCustomerOrderStatus,
  getOrderStatusMeta,
} from "@lib/util/order-status"
import { format, useTranslations } from "@lib/context/locale-context"
import React from "react"

type OrderDetailsTemplateProps = {
  order: HttpTypes.StoreOrder
}

const ArrowLeftIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </svg>
)

const OrderDetailsTemplate: React.FC<OrderDetailsTemplateProps> = ({
  order,
}) => {
  const t = useTranslations()
  const itemCount =
    order.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0
  const status = getCustomerOrderStatus(order)
  const statusMeta = getOrderStatusMeta(order)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
        <div>
          <span className="brand-eyebrow">{t.account.title}</span>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
              {format(t.order.orderHeading, { id: order.display_id })}
            </h1>
            <OrderStatusBadge
              status={status}
              className="shrink-0"
              data-testid="order-status-badge"
            />
          </div>
          <p className="mt-1 text-sm text-[#5B7080]">
            {format(t.order.createdAt, {
              date: formatOrderDateTime(order.created_at),
            })}
          </p>
        </div>

        <LocalizedClientLink
          href="/account/orders"
          prefetch
          className="inline-flex w-fit items-center gap-2 rounded-circle border border-[#0F3B59]/25 bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
          data-testid="back-to-overview-button"
        >
          <ArrowLeftIcon />
          {t.order.backToOrders}
        </LocalizedClientLink>
      </div>

      <div
        className="grid grid-cols-1 gap-6 small:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] small:items-start"
        data-testid="order-details-container"
      >
        <div className="flex flex-col gap-6">
          <section className="brand-card" data-testid="order-progress-section">
            <span className="brand-eyebrow">{t.order.progress}</span>
            <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
              {t.order.orderStatus}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#5B7080]">
              {statusMeta.description}
            </p>
            <div className="mt-6">
              <OrderTimeline order={order} />
            </div>
          </section>

          <OrderCancel order={order} />

          <OrderTracking order={order} />

          <OrderReviews order={order} />

          <OrderDisputes order={order} />

          <section className="brand-card overflow-hidden !p-0">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-5 small:px-8">
              <div>
                <span className="brand-eyebrow">{t.order.items}</span>
                <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
                  {t.order.orderContents}
                </h2>
              </div>
              <span className="brand-badge-navy">
                {itemCount} {itemCount === 1 ? t.order.itemOne : t.order.itemMany}
              </span>
            </div>
            <div className="px-6 py-2 small:px-8">
              <Items order={order} />
            </div>
          </section>

          <section className="brand-card">
            <OrderDetails order={order} showStatus />
          </section>

          <div className="grid grid-cols-1 gap-6 xsmall:grid-cols-2">
            <section className="brand-card">
              <ShippingDetails order={order} />
            </section>
            <section className="brand-card">
              <PaymentDetails order={order} />
            </section>
          </div>
        </div>

        <aside className="flex flex-col gap-6 small:sticky small:top-24">
          <section className="brand-card">
            <OrderSummary order={order} />
          </section>
          <Help />
        </aside>
      </div>
    </div>
  )
}

export default OrderDetailsTemplate
