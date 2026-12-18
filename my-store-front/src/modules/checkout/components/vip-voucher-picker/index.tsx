"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { BRAND_GOLD, BRAND_NAVY } from "@lib/brand"
import { applyPromotions } from "@lib/data/cart"
import type { StoreMembershipVoucher } from "@lib/data/membership"
import { format } from "@lib/i18n"
import { useTranslations } from "@lib/context/locale-context"
import { formatVoucherValue } from "@modules/membership/components/voucher-card"

type CheckoutCart = {
  promotions?: { code?: string | null }[] | null
}

/**
 * Lets a signed-in VIP pick one of their wallet vouchers and applies the
 * matching Medusa promotion code to the active cart. Removing it is just a
 * matter of tapping the same row again, so the on-screen totals always mirror
 * what Medusa will charge at payment time.
 */
const VipVoucherPicker = ({
  cart,
  vouchers,
}: {
  cart: CheckoutCart
  vouchers: StoreMembershipVoucher[]
}) => {
  const t = useTranslations()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [busyCode, setBusyCode] = useState<string | null>(null)

  const appliedCodes = useMemo(
    () =>
      (cart.promotions ?? [])
        .map((promotion) => promotion.code)
        .filter((code): code is string => Boolean(code)),
    [cart.promotions]
  )

  const available = useMemo(
    () =>
      vouchers.filter(
        (voucher) => voucher.status === "available" && !voucher.is_expired
      ),
    [vouchers]
  )

  if (available.length === 0) {
    return null
  }

  const appliedVoucher =
    available.find((voucher) => appliedCodes.includes(voucher.promo_code)) ??
    null

  const toggle = (voucher: StoreMembershipVoucher) => {
    setError(null)
    setBusyCode(voucher.promo_code)

    const isApplied = appliedCodes.includes(voucher.promo_code)
    const nextCodes = isApplied
      ? appliedCodes.filter((code) => code !== voucher.promo_code)
      : [...appliedCodes, voucher.promo_code]

    startTransition(async () => {
      try {
        await applyPromotions(nextCodes)
        router.refresh()
      } catch (err: any) {
        setError(err?.message || t.checkout.vipApplyFailed)
      } finally {
        setBusyCode(null)
      }
    })
  }

  return (
    <div className="flex flex-col gap-3" data-testid="vip-voucher-picker">
      <div className="flex items-center justify-between gap-3">
        <span
          className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: BRAND_NAVY }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: BRAND_GOLD }}
          />
          {t.checkout.vipPickerTitle}
        </span>
        <span className="rounded-full bg-[#EAF1F7] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0F3B59]">
          {format(t.checkout.vipAvailable, { count: available.length })}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {available.map((voucher) => {
          const applied = appliedCodes.includes(voucher.promo_code)
          const busy = busyCode === voucher.promo_code && isPending
          const value = formatVoucherValue(voucher)

          return (
            <button
              key={voucher.id}
              type="button"
              onClick={() => toggle(voucher)}
              disabled={isPending}
              className="flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70"
              style={{
                borderColor: applied ? BRAND_GOLD : "#E2E8F0",
                backgroundColor: applied ? "#FDF3DE" : "#FFFFFF",
              }}
              data-testid={`vip-voucher-option-${voucher.promo_code}`}
            >
              <span
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                style={{ borderColor: applied ? BRAND_GOLD : "#CBD5E1" }}
              >
                {applied ? (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: BRAND_GOLD }}
                  />
                ) : null}
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className="block truncate text-sm font-semibold"
                  style={{ color: BRAND_NAVY }}
                >
                  {voucher.title}
                </span>
                <span className="block truncate text-[11px] text-[#5B7080]">
                  {value} · {voucher.promo_code}
                </span>
              </span>

              <span
                className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: applied ? "#8A6414" : "#5B7080" }}
              >
                {busy ? "..." : applied ? t.checkout.vipApplied : t.checkout.vipUse}
              </span>
            </button>
          )
        })}
      </div>

      {error ? (
        <p className="text-xs text-[#B42318]" data-testid="vip-voucher-error">
          {error}
        </p>
      ) : null}

      {appliedVoucher ? (
        <p className="text-[11px] text-[#8A6414]">
          {format(t.checkout.vipAppliedNote, { title: appliedVoucher.title })}
        </p>
      ) : null}
    </div>
  )
}

export default VipVoucherPicker
