import type { ReactNode } from "react"

import { convertToLocale } from "@lib/util/money"
import { BRAND_GOLD, BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"

export type VoucherView = {
  id: string
  promo_code: string
  title: string
  description?: string | null
  discount_type: "percentage" | "fixed" | "free_shipping"
  discount_value: number
  min_purchase?: number | null
  status: "available" | "used" | "expired"
  expires_at?: string | null
  is_expired?: boolean
}

export const formatVoucherValue = (voucher: {
  discount_type: "percentage" | "fixed" | "free_shipping"
  discount_value: number
}): string => {
  if (voucher.discount_type === "percentage") {
    return `${voucher.discount_value}%`
  }

  if (voucher.discount_type === "free_shipping") {
    return "Gratis Ongkir"
  }

  return convertToLocale({
    amount: voucher.discount_value,
    currency_code: "idr",
    maximumFractionDigits: 0,
  })
}

export const formatVoucherDate = (value?: string | null): string | null => {
  if (!value) {
    return null
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  available: {
    label: "Tersedia",
    className: "bg-[#FDF3DE] text-[#8A6414]",
  },
  used: {
    label: "Terpakai",
    className: "bg-[#EAF1F7] text-[#5B7080]",
  },
  expired: {
    label: "Kedaluwarsa",
    className: "bg-[#F1F5F9] text-[#8AA0AE]",
  },
}

/**
 * Shared voucher tile used both on the membership page and in the customer's
 * voucher wallet. Purely presentational so it can render inside server
 * components; interactive actions are injected through `action`.
 */
const VoucherCard = ({
  voucher,
  action,
}: {
  voucher: VoucherView
  action?: ReactNode
}) => {
  const status = voucher.is_expired ? "expired" : voucher.status
  const statusStyle = STATUS_STYLE[status] ?? STATUS_STYLE.available
  const expiresLabel = formatVoucherDate(voucher.expires_at)
  const value = formatVoucherValue(voucher)
  const isWide = value.length > 6

  return (
    <div
      className="relative flex overflow-hidden rounded-2xl border bg-white"
      style={{ borderColor: BRAND_WARM_GRAY }}
      data-testid="membership-voucher-card"
    >
      <div
        className="flex w-[104px] shrink-0 flex-col items-center justify-center gap-1 border-r border-dashed px-3 py-4 text-center"
        style={{ borderColor: `${BRAND_GOLD}55`, backgroundColor: "#FDF3DE" }}
      >
        <span
          className={`font-semibold leading-tight ${isWide ? "text-sm" : "text-xl"}`}
          style={{ color: "#8A6414" }}
        >
          {value}
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#8A6414]">
          Voucher
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <p
            className="text-sm font-semibold leading-snug"
            style={{ color: BRAND_NAVY }}
          >
            {voucher.title}
          </p>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${statusStyle.className}`}
          >
            {statusStyle.label}
          </span>
        </div>

        {voucher.description ? (
          <p className="line-clamp-2 text-xs leading-5 text-[#5B7080]">
            {voucher.description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <code className="rounded-md bg-[#EAF1F7] px-2 py-0.5 text-[11px] font-semibold tracking-[0.08em] text-[#0F3B59]">
            {voucher.promo_code}
          </code>
          {expiresLabel ? (
            <span className="text-[11px] text-[#5B7080]">
              Berlaku s/d {expiresLabel}
            </span>
          ) : null}
        </div>

        {voucher.min_purchase ? (
          <p className="text-[11px] text-[#8AA0AE]">
            Min. belanja{" "}
            {convertToLocale({
              amount: voucher.min_purchase,
              currency_code: "idr",
              maximumFractionDigits: 0,
            })}
          </p>
        ) : null}

        {action ? <div className="mt-1.5">{action}</div> : null}
      </div>
    </div>
  )
}

export default VoucherCard
