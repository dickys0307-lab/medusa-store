import { HttpTypes } from "@medusajs/types"

import { BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"
import { convertToLocale } from "@lib/util/money"
import OrderStatusBadge from "@modules/common/components/order-status-badge"
import { getCustomerOrderStatus } from "@lib/util/order-status"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const DetailItem = ({
  label,
  value,
  valueTestId,
  valueDataValue,
}: {
  label: string
  value: React.ReactNode
  valueTestId?: string
  valueDataValue?: string | number
}) => (
  <div
    className="flex flex-col gap-1 rounded-xl border bg-white px-4 py-3"
    style={{ borderColor: BRAND_WARM_GRAY }}
  >
    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
      {label}
    </span>
    <span
      className="text-sm font-semibold text-[#0F3B59]"
      data-testid={valueTestId}
      data-value={valueDataValue}
    >
      {value}
    </span>
  </div>
)

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  return (
    <div>
      <span className="brand-eyebrow">Order information</span>
      <h2 className="mb-5 mt-1 text-xl font-semibold text-[#0F3B59]">
        Details &amp; status
      </h2>

      <div className="grid grid-cols-1 gap-3 xsmall:grid-cols-2">
        <DetailItem
          label="Confirmation sent to"
          value={order.email}
          valueTestId="order-email"
        />
        <DetailItem
          label="Order date"
          value={new Date(order.created_at).toDateString()}
          valueTestId="order-date"
        />
        <DetailItem
          label="Order number"
          value={`#${order.display_id}`}
          valueTestId="order-id"
          valueDataValue={order.display_id}
        />
        <DetailItem
          label="Order total"
          value={
            <span className="text-[#0F3B59]">
              {convertToLocale({
                amount: order.total ?? 0,
                currency_code: order.currency_code,
              })}
            </span>
          }
        />
      </div>

      {showStatus && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <OrderStatusBadge
            status={getCustomerOrderStatus(order)}
            data-testid="order-status-badge"
          />
        </div>
      )}

      <p className="mt-5 text-xs leading-5" style={{ color: BRAND_SLATE }}>
        Need to change something? Contact our team and we&apos;ll help you sort
        it out as quickly as possible.
      </p>
    </div>
  )
}

export default OrderDetails
