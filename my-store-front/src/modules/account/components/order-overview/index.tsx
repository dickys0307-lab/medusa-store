"use client"

import { useMemo, useState } from "react"

import OrderCard from "../order-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useTranslations } from "@lib/context/locale-context"
import {
  ORDER_TABS,
  ORDER_TAB_EMPTY_STATE,
  OrderTabKey,
  countOrdersByTab,
  filterOrdersByTab,
} from "@lib/util/order-status"

type OrderOverviewProps = {
  orders: HttpTypes.StoreOrder[]
}

const PackageIcon = () => (
  <svg
    width="26"
    height="26"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z" />
    <path d="m3 8.5 9 5.5 9-5.5M12 21v-7" />
  </svg>
)

const EmptyState = ({
  title,
  description,
  withCta = false,
  testId,
}: {
  title: string
  description: string
  withCta?: boolean
  testId?: string
}) => {
  const t = useTranslations()
  return (
    <div
      className="brand-card flex w-full flex-col items-center gap-4 py-14 text-center"
      data-testid={testId}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF1F7] text-[#0F3B59]">
        <PackageIcon />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="text-lg font-semibold text-[#0F3B59]">{title}</h2>
        <p className="text-sm leading-6 text-[#5B7080]">{description}</p>
      </div>
      {withCta && (
        <LocalizedClientLink
          href="/store"
          prefetch
          className="brand-button-primary mt-1"
          data-testid="continue-shopping-button"
        >
          {t.cart.emptyCta}
        </LocalizedClientLink>
      )}
    </div>
  )
}

const OrderOverview = ({ orders }: OrderOverviewProps) => {
  const t = useTranslations()
  const [activeTab, setActiveTab] = useState<OrderTabKey>("all")

  const list = useMemo(() => orders ?? [], [orders])
  const counts = useMemo(() => countOrdersByTab(list), [list])
  const visibleOrders = useMemo(
    () => filterOrdersByTab(list, activeTab),
    [list, activeTab]
  )

  if (list.length === 0) {
    return (
      <EmptyState
        title={ORDER_TAB_EMPTY_STATE.all.title}
        description={ORDER_TAB_EMPTY_STATE.all.description}
        withCta
        testId="no-orders-container"
      />
    )
  }

  const activeEmptyState = ORDER_TAB_EMPTY_STATE[activeTab]

  return (
    <div className="flex w-full flex-col gap-5">
      <div
        className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-0.5"
        role="tablist"
        aria-label={t.account.filterOrders}
        data-testid="order-tabs"
      >
        {ORDER_TABS.map((tab) => {
          const isActive = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={clx(
                "inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-circle border px-4 text-xs font-semibold tracking-[0.02em] transition-colors",
                isActive
                  ? "border-[#0F3B59] bg-[#0F3B59] text-white"
                  : "border-[#E2E8F0] bg-white text-[#5B7080] hover:border-[#0F3B59]/40 hover:text-[#0F3B59]"
              )}
              data-testid={`order-tab-${tab.key}`}
            >
              {tab.label}
              <span
                className={clx(
                  "inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-[#EAF1F7] text-[#5B7080]"
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          )
        })}
      </div>

      {visibleOrders.length > 0 ? (
        <div
          className="flex w-full flex-col gap-4"
          data-testid="orders-container"
        >
          {visibleOrders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={activeEmptyState.title}
          description={activeEmptyState.description}
          testId="no-orders-in-tab-container"
        />
      )}
    </div>
  )
}

export default OrderOverview
