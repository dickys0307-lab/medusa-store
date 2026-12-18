"use client"

import { convertToLocale } from "@lib/util/money"
import { useTranslations } from "@lib/context/locale-context"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    subtotal?: number | null
    tax_total?: number | null
    currency_code: string
    item_subtotal?: number | null
    shipping_subtotal?: number | null
    discount_subtotal?: number | null
  }
}

const CartTotals: React.FC<CartTotalsProps> = ({ totals }) => {
  const t = useTranslations()
  const {
    currency_code,
    total,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    discount_subtotal,
  } = totals

  return (
    <div>
      <div className="flex flex-col gap-y-2.5 text-sm text-[#5B7080]">
        <div className="flex items-center justify-between">
          <span>{t.common.subtotal}</span>
          <span
            className="text-[#0F3B59]"
            data-testid="cart-subtotal"
            data-value={item_subtotal || 0}
          >
            {convertToLocale({ amount: item_subtotal ?? 0, currency_code })}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>{t.common.shipping}</span>
          <span
            className="text-[#0F3B59]"
            data-testid="cart-shipping"
            data-value={shipping_subtotal || 0}
          >
            {convertToLocale({ amount: shipping_subtotal ?? 0, currency_code })}
          </span>
        </div>
        {!!discount_subtotal && (
          <div className="flex items-center justify-between">
            <span>{t.common.discount}</span>
            <span
              className="text-[#8A6414]"
              data-testid="cart-discount"
              data-value={discount_subtotal || 0}
            >
              -{" "}
              {convertToLocale({
                amount: discount_subtotal ?? 0,
                currency_code,
              })}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span>{t.common.tax}</span>
          <span
            className="text-[#0F3B59]"
            data-testid="cart-taxes"
            data-value={tax_total || 0}
          >
            {convertToLocale({ amount: tax_total ?? 0, currency_code })}
          </span>
        </div>
      </div>

      <div className="my-4 h-px w-full bg-[#E2E8F0]" />

      <div className="flex items-center justify-between rounded-xl bg-[#F7FAFC] px-4 py-3.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-[#0F3B59]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
          {t.common.total}
        </span>
        <span
          className="text-xl font-semibold text-[#0F3B59]"
          data-testid="cart-total"
          data-value={total || 0}
        >
          {convertToLocale({ amount: total ?? 0, currency_code })}
        </span>
      </div>
    </div>
  )
}

export default CartTotals
