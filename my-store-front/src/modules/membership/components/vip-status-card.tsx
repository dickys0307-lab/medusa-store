import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BRAND_GOLD, BRAND_NAVY } from "@lib/brand"
import { formatVoucherDate } from "./voucher-card"
import type { CustomerMembership } from "@lib/data/membership"

const VipStatusCard = ({
  membership,
  availableCount,
}: {
  membership: CustomerMembership
  availableCount: number
}) => {
  const validUntil = formatVoucherDate(membership.expires_at)

  return (
    <div
      className="relative overflow-hidden rounded-[26px] p-6 text-white shadow-[0_30px_70px_-40px_rgba(15,59,89,0.9)] small:p-8"
      style={{ backgroundColor: BRAND_NAVY }}
      data-testid="vip-status-card"
    >
      <span
        className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full opacity-20 blur-2xl"
        style={{ backgroundColor: BRAND_GOLD }}
      />

      <div className="relative flex flex-col gap-5 small:flex-row small:items-center small:justify-between">
        <div className="flex flex-col gap-2">
          <span
            className="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em]"
            style={{ backgroundColor: "rgba(219,161,44,0.18)", color: BRAND_GOLD }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: BRAND_GOLD }}
            />
            VIP Active
          </span>
          <h2 className="text-2xl font-semibold tracking-tight small:text-3xl">
            {membership.plan_name || "Norda VIP Member"}
          </h2>
          <p className="text-sm text-white/70">
            {validUntil
              ? `Berlaku sampai ${validUntil}`
              : "Status keanggotaan aktif"}
          </p>
          <p className="text-sm text-white/70">
            Kamu punya{" "}
            <span className="font-semibold" style={{ color: BRAND_GOLD }}>
              {availableCount}
            </span>{" "}
            voucher siap dipakai.
          </p>
        </div>

        <LocalizedClientLink
          href="/account/vouchers"
          prefetch
          className="inline-flex h-12 items-center justify-center rounded-full px-7 text-[11px] font-semibold uppercase tracking-[0.16em] transition-transform duration-300 hover:-translate-y-0.5"
          style={{ backgroundColor: BRAND_GOLD, color: BRAND_NAVY }}
          data-testid="vip-view-vouchers-link"
        >
          Lihat Voucher Saya
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default VipStatusCard
