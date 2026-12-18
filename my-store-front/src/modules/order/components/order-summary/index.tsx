"use client"

import { useTranslations } from "@lib/context/locale-context"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

import { BRAND_WARM_GRAY } from "@lib/brand"

type OrderSummaryProps = {
  order: HttpTypes.StoreOrder
}

const OrderSummary = ({ order }: OrderSummaryProps) => {
  const t = useTranslations()
  const getAmount = (amount?: number | null) => {
    if (!amount) {
      return convertToLocale({
        amount: 0,
        currency_code: order.currency_code,
      })
    }

    return convertToLocale({
      amount,
      currency_code: order.currency_code,
    })
  }

  return (
    <div>
      <span className="brand-eyebrow">{t.order.summaryEyebrow}</span>
      <h2 className="mb-5 mt-1 text-xl font-semibold text-[#0F3B59]">
        {t.order.summary}
      </h2>

      <div className="flex flex-col gap-2.5 text-sm text-[#5B7080]">
        <div className="flex items-center justify-between">
          <span>{t.common.subtotal}</span>
          <span className="font-medium text-[#0F3B59]">
            {getAmount(order.subtotal)}
          </span>
        </div>

        {order.discount_total > 0 && (
          <div className="flex items-center justify-between">
            <span>{t.common.discount}</span>
            <span className="font-medium text-[#8A6414]">
              - {getAmount(order.discount_total)}
            </span>
          </div>
        )}

        {order.gift_card_total > 0 && (
          <div className="flex items-center justify-between">
            <span>{t.order.giftCard}</span>
            <span className="font-medium text-[#8A6414]">
              - {getAmount(order.gift_card_total)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span>{t.common.shipping}</span>
          <span className="font-medium text-[#0F3B59]">
            {getAmount(order.shipping_total)}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span>{t.order.taxes}</span>
          <span className="font-medium text-[#0F3B59]">
            {getAmount(order.tax_total)}
          </span>
        </div>
      </div>

      <div
        className="my-4 h-px w-full border-b border-dashed"
        style={{ borderColor: BRAND_WARM_GRAY }}
      />

      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold text-[#0F3B59]">{t.common.total}</span>
        <span className="text-xl font-semibold text-[#0F3B59]">
          {getAmount(order.total)}
        </span>
      </div>
    </div>
  )
}

export default OrderSummary
