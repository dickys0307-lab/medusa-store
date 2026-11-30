"use client"

import { useMemo, useState } from "react"
import { clx } from "@medusajs/ui"

import { BRAND_GOLD, BRAND_NAVY } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import VoucherCard from "./voucher-card"
import type {
  MembershipVoucherCounts,
  StoreMembershipVoucher,
} from "@lib/data/membership"

type FilterKey = "available" | "used" | "expired"

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "available", label: "Tersedia" },
  { key: "used", label: "Terpakai" },
  { key: "expired", label: "Kedaluwarsa" },
]

const VoucherWallet = ({
  vouchers,
  counts,
}: {
  vouchers: StoreMembershipVoucher[]
  counts: MembershipVoucherCounts
}) => {
  const [filter, setFilter] = useState<FilterKey>("available")

  const grouped = useMemo(() => {
    return {
      available: vouchers.filter(
        (voucher) => voucher.status === "available" && !voucher.is_expired
      ),
      used: vouchers.filter((voucher) => voucher.status === "used"),
      expired: vouchers.filter(
        (voucher) => voucher.status === "expired" || voucher.is_expired
      ),
    }
  }, [vouchers])

  const list = grouped[filter]

  const emptyMessage: Record<FilterKey, string> = {
    available: "Belum ada voucher tersedia. Gabung VIP untuk mendapatkannya.",
    used: "Belum ada voucher yang terpakai.",
    expired: "Tidak ada voucher kedaluwarsa.",
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className="brand-eyebrow">Voucher Wallet</span>
        <h1
          className="text-2xl font-semibold tracking-tight small:text-3xl"
          style={{ color: BRAND_NAVY }}
        >
          Voucher saya
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          Semua voucher VIP milikmu terkumpul di sini. Pilih salah satu dan pakai
          saat checkout untuk memotong total belanja secara otomatis.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const active = filter === item.key
          const count = counts[item.key] ?? grouped[item.key].length
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={clx(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors",
                active
                  ? "border-transparent text-white"
                  : "border-[#E2E8F0] bg-white text-[#5B7080] hover:text-[#0F3B59]"
              )}
              style={active ? { backgroundColor: BRAND_NAVY } : undefined}
              data-testid={`voucher-filter-${item.key}`}
            >
              {item.label}
              <span
                className={clx(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                  active ? "bg-white/15 text-white" : "bg-[#EAF1F7] text-[#0F3B59]"
                )}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {list.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 xsmall:grid-cols-2">
          {list.map((voucher) => (
            <VoucherCard
              key={voucher.id}
              voucher={voucher}
              action={
                filter === "available" ? (
                  <LocalizedClientLink
                    href="/store"
                    prefetch
                    className="inline-flex h-9 items-center justify-center rounded-full px-4 text-[10px] font-semibold uppercase tracking-[0.14em] transition-transform duration-300 hover:-translate-y-0.5"
                    style={{ backgroundColor: BRAND_GOLD, color: BRAND_NAVY }}
                    data-testid="voucher-use-now"
                  >
                    Gunakan Sekarang
                  </LocalizedClientLink>
                ) : null
              }
            />
          ))}
        </div>
      ) : (
        <div
          className="flex flex-col items-start gap-4 rounded-2xl border bg-white p-6"
          style={{ borderColor: "#E2E8F0" }}
        >
          <p className="text-sm text-[#5B7080]">{emptyMessage[filter]}</p>
          {filter === "available" ? (
            <LocalizedClientLink
              href="/membership"
              prefetch
              className="inline-flex h-10 items-center justify-center rounded-full px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white"
              style={{ backgroundColor: BRAND_NAVY }}
            >
              Gabung Norda VIP
            </LocalizedClientLink>
          ) : null}
        </div>
      )}
    </div>
  )
}

export default VoucherWallet
