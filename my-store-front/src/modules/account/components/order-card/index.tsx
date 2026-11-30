import { useMemo } from "react"

import Thumbnail from "@modules/products/components/thumbnail"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { BRAND_WARM_GRAY } from "@lib/brand"

type OrderCardProps = {
  order: HttpTypes.StoreOrder
}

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
  const numberOfLines = useMemo(() => {
    return (
      order.items?.reduce((acc, item) => {
        return acc + item.quantity
      }, 0) ?? 0
    )
  }, [order])

  const numberOfProducts = useMemo(() => {
    return order.items?.length ?? 0
  }, [order])

  return (
    <div
      className="overflow-hidden rounded-[22px] border bg-white"
      style={{ borderColor: BRAND_WARM_GRAY }}
      data-testid="order-card"
    >
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-5 py-4 small:flex-row small:items-center small:justify-between">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            Order
          </span>
          <p className="text-lg font-semibold text-[#0F3B59]">
            #
            <span data-testid="order-display-id">{order.display_id}</span>
          </p>
        </div>
        <span className="brand-badge-gold w-fit">
          {order.fulfillment_status === "fulfilled"
            ? "Fulfilled"
            : order.fulfillment_status === "shipped"
            ? "Shipped"
            : "Processing"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#E2E8F0] px-5 py-3 text-xs text-[#5B7080]">
        <span data-testid="order-created-at">
          {new Date(order.created_at).toDateString()}
        </span>
        <span className="h-1 w-1 rounded-full bg-[#DBA12C]" aria-hidden />
        <span className="font-semibold text-[#0F3B59]" data-testid="order-amount">
          {convertToLocale({
            amount: order.total,
            currency_code: order.currency_code,
          })}
        </span>
        <span className="h-1 w-1 rounded-full bg-[#DBA12C]" aria-hidden />
        <span>{`${numberOfLines} ${numberOfLines > 1 ? "items" : "item"}`}</span>
      </div>

      <div className="px-5 py-4">
        <div className="grid grid-cols-3 gap-3 small:grid-cols-4">
          {order.items?.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-y-2"
              data-testid="order-item"
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <Thumbnail thumbnail={item.thumbnail} images={[]} size="full" />
              </div>
              <div className="flex items-center gap-1 text-[11px] text-[#5B7080]">
                <span
                  className="truncate font-semibold text-[#0F3B59]"
                  data-testid="item-title"
                >
                  {item.title}
                </span>
                <span>x</span>
                <span data-testid="item-quantity">{item.quantity}</span>
              </div>
            </div>
          ))}

          {numberOfProducts > 3 && (
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#EAF1F7] p-3 text-center">
              <span className="text-sm font-semibold text-[#0F3B59]">
                +{numberOfProducts - 3}
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#5B7080]">
                more
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end border-t border-[#E2E8F0] px-5 py-4">
        <LocalizedClientLink
          href={`/account/orders/details/${order.id}`}
          prefetch
          className="group inline-flex items-center gap-2 rounded-circle bg-[#0F3B59] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-all duration-300 hover:bg-[#0B2E45]"
          data-testid="order-details-link"
        >
          See details
          <span className="transition-transform duration-300 group-hover:translate-x-1">
            <ArrowIcon />
          </span>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderCard
