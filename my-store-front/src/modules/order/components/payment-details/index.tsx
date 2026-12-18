"use client"

import { isStripeLike, paymentInfoMap } from "@lib/constants"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

import { BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"
import { format, useTranslations } from "@lib/context/locale-context"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const t = useTranslations()
  const payment = order.payment_collections?.[0]?.payments?.[0]
  const provider = payment ? paymentInfoMap[payment.provider_id] : undefined

  return (
    <div>
      <span className="brand-eyebrow">{t.order.paymentEyebrow}</span>
      <h2 className="mb-5 mt-1 text-xl font-semibold text-[#0F3B59]">
        {t.order.paymentDetails}
      </h2>

      {payment ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
              {t.order.paymentMethodLabel}
            </span>
            <span
              className="text-sm font-semibold text-[#0F3B59]"
              data-testid="payment-method"
            >
              {provider?.title ?? payment.provider_id}
            </span>
          </div>

          <div
            className="h-px w-full"
            style={{ backgroundColor: BRAND_WARM_GRAY }}
            aria-hidden
          />

          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
              {t.order.paymentDetails}
            </span>
            <div className="flex items-center gap-2">
              {provider?.icon && (
                <span className="flex h-8 w-fit items-center rounded-lg border border-[#E2E8F0] bg-white px-2">
                  {provider.icon}
                </span>
              )}
              <span
                className="text-sm leading-6"
                style={{ color: BRAND_SLATE }}
                data-testid="payment-amount"
              >
                {isStripeLike(payment.provider_id) &&
                payment.data?.card_last4
                  ? `**** **** **** ${payment.data.card_last4}`
                  : format(t.order.paymentPaidAt, {
                      amount: convertToLocale({
                        amount: payment.amount,
                        currency_code: order.currency_code,
                      }),
                      date: new Date(
                        payment.created_at ?? ""
                      ).toLocaleString(),
                    })}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm" style={{ color: BRAND_SLATE }}>
          {t.order.noPaymentInfo}
        </p>
      )}
    </div>
  )
}

export default PaymentDetails
