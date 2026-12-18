"use client"

import { HttpTypes } from "@medusajs/types"

import { BRAND_SLATE, BRAND_WARM_GRAY, SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"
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
  const t = useTranslations()
  return (
    <div>
      <span className="brand-eyebrow">{t.order.information}</span>
      <h2 className="mb-5 mt-1 text-xl font-semibold text-[#0F3B59]">
        {t.order.detailsStatus}
      </h2>

      <div className="grid grid-cols-1 gap-3 xsmall:grid-cols-2">
        <DetailItem
          label={t.order.confirmationSentTo}
          value={order.email}
          valueTestId="order-email"
        />
        <DetailItem
          label={t.order.orderDateLabel}
          value={new Date(order.created_at).toDateString()}
          valueTestId="order-date"
        />
        <DetailItem
          label={t.order.orderNumber}
          value={`#${order.display_id}`}
          valueTestId="order-id"
          valueDataValue={order.display_id}
        />
        <DetailItem
          label={t.order.orderTotalLabel}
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
        {t.order.changeOrderPrefix}
        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[#0F3B59] underline decoration-[#DBA12C] decoration-2 underline-offset-4 transition-colors hover:text-[#8A6414]"
        >
          {SUPPORT_PHONE_DISPLAY}
        </a>
        {t.order.changeOrderSuffix}
      </p>
    </div>
  )
}

export default OrderDetails
