import { convertToLocale } from "@lib/util/money"
import { BRAND_GOLD, BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MembershipSubscribe from "../components/membership-subscribe"
import VipStatusCard from "../components/vip-status-card"
import VoucherCard, { formatVoucherValue } from "../components/voucher-card"
import type {
  MembershipPlan,
  MembershipSnapshot,
} from "@lib/data/membership"

const VIP_PERKS = [
  {
    title: "Voucher diskon belanja",
    body: "Potongan harga langsung untuk setiap pembelian di Norda.",
  },
  {
    title: "Gratis ongkir",
    body: "Bebas biaya kirim untuk pengiriman dalam negeri hingga batas tertentu.",
  },
  {
    title: "Harga member eksklusif",
    body: "Akses promo dan penawaran khusus yang hanya untuk member VIP.",
  },
  {
    title: "Bisa dipakai berkali-kali",
    body: "Voucher masuk otomatis ke dompet akun dan siap dipakai kapan saja.",
  },
]

const STEPS = [
  {
    step: "01",
    title: "Pilih & bayar",
    body: "Tentukan paket VIP dan bayar lewat Midtrans, Xendit, atau simulasi manual.",
  },
  {
    step: "02",
    title: "Voucher masuk otomatis",
    body: "Begitu pembayaran sukses, paket voucher langsung muncul di dompet akunmu.",
  },
  {
    step: "03",
    title: "Pakai saat checkout",
    body: "Pilih voucher di langkah pembayaran dan total belanjamu langsung terpotong.",
  },
]

const MembershipTemplate = ({
  countryCode,
  isAuthenticated,
  snapshot,
  plans,
  returnStatus,
  returnReference,
}: {
  countryCode: string
  isAuthenticated: boolean
  snapshot: MembershipSnapshot | null
  plans: MembershipPlan[]
  returnStatus?: string | null
  returnReference?: string | null
}) => {
  const membership = snapshot?.membership ?? null
  const activeMembership =
    membership && membership.status === "active" ? membership : null
  const pendingMembership =
    (snapshot?.memberships ?? []).find((item) => item.status === "pending") ??
    null

  const primaryPlan = plans[0] ?? null
  const voucherTemplates = primaryPlan?.voucher_templates ?? []
  const benefits = primaryPlan?.benefits ?? []
  const availableVouchers = (snapshot?.vouchers ?? []).filter(
    (voucher) => voucher.status === "available" && !voucher.is_expired
  )

  const priceLabel = primaryPlan
    ? convertToLocale({
        amount: primaryPlan.price,
        currency_code: "idr",
        maximumFractionDigits: 0,
      })
    : null

  return (
    <div className="bg-white">
      {/* Hero */}
      <section
        className="relative overflow-hidden"
        style={{ backgroundColor: BRAND_NAVY }}
      >
        <span
          className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: BRAND_GOLD }}
        />
        <span className="pointer-events-none absolute -right-16 bottom-0 h-64 w-64 rounded-full bg-white/5 blur-3xl" />

        <div className="content-container relative flex flex-col items-center gap-5 py-14 text-center small:py-20">
          <span
            className="inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em]"
            style={{ color: BRAND_GOLD }}
          >
            <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
            Norda VIP Membership
            <span className="h-px w-8" style={{ backgroundColor: BRAND_GOLD }} />
          </span>

          <h1 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-white small:text-5xl">
            Belanja lebih hemat dengan{" "}
            <span style={{ color: BRAND_GOLD }}>Norda VIP</span>
          </h1>

          <p className="max-w-xl text-sm leading-6 text-white/70 small:text-base">
            Satu paket keanggotaan, sederet voucher diskon dan gratis ongkir yang
            langsung masuk ke dompet akunmu dan siap dipakai di setiap checkout.
          </p>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
            {["Voucher diskon", "Gratis ongkir", "Harga spesial member"].map(
              (chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-white/80"
                >
                  {chip}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      <div className="content-container flex flex-col gap-10 py-12 small:gap-14 small:py-16">
        {activeMembership ? (
          <VipStatusCard
            membership={activeMembership}
            availableCount={snapshot?.counts.available ?? availableVouchers.length}
          />
        ) : null}

        {/* Plan + perks */}
        <section className="grid grid-cols-1 gap-8 small:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] small:items-start small:gap-12">
          {/* Plan card */}
          <div
            className="relative overflow-hidden rounded-[26px] border bg-white p-6 shadow-[0_30px_80px_-60px_rgba(15,59,89,0.65)] small:p-8"
            style={{ borderColor: BRAND_WARM_GRAY }}
          >
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className="text-[11px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: BRAND_GOLD }}
                >
                  Paket unggulan
                </span>
                <h2
                  className="mt-1.5 text-2xl font-semibold tracking-tight"
                  style={{ color: BRAND_NAVY }}
                >
                  {primaryPlan?.name ?? "Norda VIP Pass"}
                </h2>
              </div>
            </div>

            {primaryPlan?.description ? (
              <p className="mt-2 text-sm leading-6 text-[#5B7080]">
                {primaryPlan.description}
              </p>
            ) : null}

            <div className="mt-5 flex items-end gap-2">
              <span
                className="text-4xl font-semibold tracking-tight"
                style={{ color: BRAND_NAVY }}
              >
                {priceLabel ?? "—"}
              </span>
              {primaryPlan ? (
                <span className="pb-1 text-sm text-[#5B7080]">
                  / {primaryPlan.duration_days} hari
                </span>
              ) : null}
            </div>

            {benefits.length > 0 ? (
              <ul className="mt-6 flex flex-col gap-2.5">
                {benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5">
                    <span
                      className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                      style={{ backgroundColor: BRAND_NAVY }}
                    >
                      ✓
                    </span>
                    <span className="text-sm leading-6 text-[#33506A]">
                      {benefit}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="my-6 h-px w-full" style={{ backgroundColor: BRAND_WARM_GRAY }} />

            <MembershipSubscribe
              plan={primaryPlan}
              isAuthenticated={isAuthenticated}
              countryCode={countryCode}
              pendingMembership={pendingMembership}
              returnStatus={returnStatus}
              returnReference={returnReference}
            />
          </div>

          {/* Perks + bundled vouchers */}
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-1 gap-3 xsmall:grid-cols-2">
              {VIP_PERKS.map((perk) => (
                <div
                  key={perk.title}
                  className="rounded-2xl border bg-white p-4"
                  style={{ borderColor: BRAND_WARM_GRAY }}
                >
                  <p
                    className="text-sm font-semibold"
                    style={{ color: BRAND_NAVY }}
                  >
                    {perk.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#5B7080]">
                    {perk.body}
                  </p>
                </div>
              ))}
            </div>

            <div>
              <h3
                className="text-lg font-semibold tracking-tight"
                style={{ color: BRAND_NAVY }}
              >
                Voucher yang langsung kamu terima
              </h3>
              <p className="mt-1 text-sm text-[#5B7080]">
                Paket ini menyertakan {voucherTemplates.length} voucher yang masuk
                otomatis ke akunmu saat membership aktif.
              </p>

              {voucherTemplates.length > 0 ? (
                <div className="mt-4 flex flex-col gap-3">
                  {voucherTemplates.map((template, index) => (
                    <div
                      key={`${template.title}-${index}`}
                      className="flex items-center gap-4 rounded-2xl border bg-white px-4 py-3.5"
                      style={{ borderColor: BRAND_WARM_GRAY }}
                    >
                      <span
                        className="flex min-w-[76px] items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold"
                        style={{
                          backgroundColor: "#FDF3DE",
                          color: "#8A6414",
                        }}
                      >
                        {formatVoucherValue(template)}
                      </span>
                      <div className="min-w-0">
                        <p
                          className="text-sm font-semibold"
                          style={{ color: BRAND_NAVY }}
                        >
                          {template.title}
                        </p>
                        {template.description ? (
                          <p className="text-xs leading-5 text-[#5B7080]">
                            {template.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm text-[#8AA0AE]">
                  Belum ada paket aktif. Silakan muat ulang beberapa saat lagi.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Active member vouchers */}
        {activeMembership && availableVouchers.length > 0 ? (
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <h3
                className="text-lg font-semibold tracking-tight"
                style={{ color: BRAND_NAVY }}
              >
                Voucher aktif kamu
              </h3>
              <LocalizedClientLink
                href="/account/vouchers"
                prefetch
                className="text-xs font-semibold uppercase tracking-[0.14em]"
                style={{ color: "#8A6414" }}
              >
                Lihat semua →
              </LocalizedClientLink>
            </div>
            <div className="grid grid-cols-1 gap-3 small:grid-cols-2">
              {availableVouchers.slice(0, 4).map((voucher) => (
                <VoucherCard key={voucher.id} voucher={voucher} />
              ))}
            </div>
          </section>
        ) : null}

        {/* How it works */}
        <section>
          <h3
            className="text-lg font-semibold tracking-tight"
            style={{ color: BRAND_NAVY }}
          >
            Cara kerja Norda VIP
          </h3>
          <div className="mt-5 grid grid-cols-1 gap-4 xsmall:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border bg-white p-5"
                style={{ borderColor: BRAND_WARM_GRAY }}
              >
                <span
                  className="text-2xl font-semibold tracking-tight"
                  style={{ color: BRAND_GOLD }}
                >
                  {item.step}
                </span>
                <p
                  className="mt-3 text-sm font-semibold"
                  style={{ color: BRAND_NAVY }}
                >
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#5B7080]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export default MembershipTemplate
