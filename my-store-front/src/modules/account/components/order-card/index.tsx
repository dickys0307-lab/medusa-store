"use client"

import { useMemo } from "react"

import Thumbnail from "@modules/products/components/thumbnail"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import OrderStatusBadge from "@modules/common/components/order-status-badge"
import { convertToLocale } from "@lib/util/money"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"
import { HttpTypes } from "@medusajs/types"
import {
  formatOrderDate,
  getCustomerOrderStatus,
  getItemVariantLabel,
  getOrderItemCount,
} from "@lib/util/order-status"

type OrderCardProps = {
  order: HttpTypes.StoreOrder
}

const MAX_VISIBLE_ITEMS = 3

const ArrowIcon = () => (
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
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const OrderCard = ({ order }: OrderCardProps) => {
  const t = useTranslations()
  const status = getCustomerOrderStatus(order)
  const detailHref = `/account/orders/details/${order.id}`

  const items = useMemo(() => order.items ?? [], [order])
  const itemCount = useMemo(() => getOrderItemCount(order), [order])
  const visibleItems = useMemo(
    () => items.slice(0, MAX_VISIBLE_ITEMS),
    [items]
  )
  const remainingItems = Math.max(items.length - MAX_VISIBLE_ITEMS, 0)

  const total = convertToLocale({
    amount: order.total ?? 0,
    currency_code: order.currency_code,
  })

  return (
    <article
      className="group/card overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white transition-shadow duration-300 hover:shadow-[0_24px_60px_-46px_rgba(15,59,89,0.55)]"
      data-testid="order-card"
    >
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4">
        <div className="min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            {t.account.orderNumber}
          </span>
          <p className="text-lg font-semibold text-[#0F3B59]">
            #{""}
            <span data-testid="order-display-id">{order.display_id}</span>
          </p>
          <p
            className="mt-0.5 text-xs text-[#5B7080]"
            data-testid="order-created-at"
          >
            {formatOrderDate(order.created_at)}
          </p>
        </div>
        <OrderStatusBadge
          status={status}
          className="shrink-0"
          data-testid="order-status-badge"
        />
      </header>

      {/* Body — items */}
      <div className="flex flex-col divide-y divide-[#F1F5F9] px-5">
        {visibleItems.map((item) => {
          const variantLabel = getItemVariantLabel(item)
          return (
            <div
              key={item.id}
              className="flex items-center gap-3.5 py-4"
              data-testid="order-item"
            >
              <Thumbnail
                thumbnail={item.thumbnail}
                size="square"
                className="h-14 w-14 shrink-0 rounded-xl border border-[#E2E8F0]"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className="truncate text-sm font-semibold text-[#0F3B59]"
                  data-testid="item-title"
                >
                  {item.product_title ?? item.title}
                </span>
                {variantLabel && (
                  <span className="truncate text-xs text-[#5B7080]">
                    {variantLabel}
                  </span>
                )}
              </div>
              <span
                className="shrink-0 text-xs text-[#5B7080]"
                data-testid="item-quantity"
              >
                {item.quantity}×
              </span>
            </div>
          )
        })}

        {remainingItems > 0 && (
          <p className="py-3 text-xs font-medium text-[#5B7080]">
            {format(t.account.moreProducts, { count: remainingItems })}
          </p>
        )}
      </div>

      {/* Footer */}
      <footer className="flex flex-col gap-4 border-t border-[#E2E8F0] bg-[#FCFDFE] px-5 py-4 small:flex-row small:items-center small:justify-between">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
            {format(
              itemCount === 1
                ? t.account.totalItemsOne
                : t.account.totalItemsMany,
              { count: itemCount }
            )}
          </span>
          <span
            className="text-lg font-semibold text-[#0F3B59]"
            data-testid="order-amount"
          >
            {total}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {status === "to_pay" && (
            <LocalizedClientLink
              href={detailHref}
              prefetch
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-circle bg-[#DBA12C] px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#C08D1F]"
              data-testid="order-pay-now-link"
            >
              {t.account.payNow}
            </LocalizedClientLink>
          )}

          <LocalizedClientLink
            href={detailHref}
            prefetch
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-circle bg-[#0F3B59] px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0B2E45]"
            data-testid="order-details-link"
          >
            {t.order.viewDetails}
            <span className="transition-transform duration-300 group-hover/card:translate-x-1">
              <ArrowIcon />
            </span>
          </LocalizedClientLink>
        </div>
      </footer>
    </article>
  )
}

export default OrderCard
