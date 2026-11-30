"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, toast } from "@medusajs/ui"

import { BRAND_ACTION_BUTTON, BRAND_GOLD, BRAND_NAVY } from "@lib/brand"
import { loadSnap } from "@lib/midtrans"
import {
  confirmMembership,
  subscribeMembership,
  type CustomerMembership,
  type MembershipPlan,
  type MembershipProvider,
} from "@lib/data/membership"

const PROVIDERS: {
  id: MembershipProvider
  label: string
  description: string
}[] = [
  {
    id: "midtrans",
    label: "Midtrans",
    description: "QRIS, GoPay, ShopeePay, Virtual Account & kartu",
  },
  {
    id: "xendit",
    label: "Xendit",
    description: "Invoice / Virtual Account / e-wallet",
  },
  {
    id: "manual",
    label: "Manual (Simulasi)",
    description: "Aktivasi instan untuk pengujian lokal",
  },
]

type MembershipSubscribeProps = {
  plan: MembershipPlan | null
  isAuthenticated: boolean
  countryCode: string
  pendingMembership?: CustomerMembership | null
  returnStatus?: string | null
  returnReference?: string | null
}

const MembershipSubscribe = ({
  plan,
  isAuthenticated,
  countryCode,
  pendingMembership,
  returnStatus,
  returnReference,
}: MembershipSubscribeProps) => {
  const router = useRouter()
  const [provider, setProvider] = useState<MembershipProvider>("midtrans")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmingPending, setConfirmingPending] = useState(false)
  const returnHandled = useRef(false)

  // When Xendit sends the customer back with ?status=success we verify the
  // payment server-side and activate the membership automatically.
  useEffect(() => {
    if (
      !isAuthenticated ||
      returnStatus !== "success" ||
      returnHandled.current
    ) {
      return
    }

    returnHandled.current = true

    ;(async () => {
      setLoading(true)
      let unauthorized = false

      try {
        const result = await confirmMembership({
          reference: returnReference ?? undefined,
        })

        if (result.unauthorized) {
          unauthorized = true
          return
        }

        if (result.activated) {
          toast.success("Pembayaran diterima — VIP kamu aktif!")
        } else {
          toast.success("Pembayaran sedang diverifikasi. Status VIP segera aktif.")
        }
      } catch {
        // Silent: the page reload below re-reads the latest status anyway.
      } finally {
        setLoading(false)
        if (unauthorized) {
          router.replace(`/${countryCode}/account`)
        } else {
          router.replace(`/${countryCode}/membership`)
          router.refresh()
        }
      }
    })()
  }, [isAuthenticated, returnStatus, returnReference, countryCode, router])

  const handleSubscribe = async () => {
    setError(null)

    if (!isAuthenticated) {
      router.push(`/${countryCode}/account`)
      return
    }

    if (!plan) {
      setError("Paket membership belum tersedia. Coba lagi sebentar lagi.")
      return
    }

    setLoading(true)

    try {
      const result = await subscribeMembership({
        planId: plan.id,
        provider,
      })

      if (result.unauthorized) {
        toast.error("Sesi Anda berakhir", {
          description:
            result.message ??
            "Silakan masuk kembali untuk melanjutkan pembelian VIP.",
        })
        router.push(`/${countryCode}/account`)
        return
      }

      if (!result.success || !result.membership) {
        throw new Error(
          result.message || "Gagal memulai pembelian membership."
        )
      }

      const membership = result.membership
      const payment = result.payment

      // Manual / simulation: activate immediately.
      if (provider === "manual" || !payment || payment.manual) {
        const confirmed = await confirmMembership({
          membershipId: membership.id,
        })

        if (confirmed.unauthorized) {
          toast.error("Sesi Anda berakhir", {
            description: confirmed.message,
          })
          router.push(`/${countryCode}/account`)
          return
        }

        if (!confirmed.success || !confirmed.activated) {
          throw new Error(
            confirmed.message || "Membership belum dapat diaktifkan."
          )
        }

        toast.success("Selamat! Membership Norda VIP kamu aktif.")
        router.refresh()
        return
      }

      if (provider === "midtrans") {
        if (!payment.token) {
          throw new Error("Token pembayaran Midtrans tidak tersedia.")
        }

        const token = payment.token
        const snap = await loadSnap()

        await new Promise<void>((resolve, reject) => {
          snap.pay(token, {
            onSuccess: () => resolve(),
            onPending: () => resolve(),
            onError: () => reject(new Error("Pembayaran Midtrans gagal.")),
            onClose: () =>
              reject(
                new Error(
                  "Jendela pembayaran ditutup sebelum pembayaran selesai."
                )
              ),
          })
        })

        const confirmed = await confirmMembership({
          membershipId: membership.id,
        })

        if (confirmed.activated) {
          toast.success("Pembayaran diterima — VIP kamu aktif!")
        } else {
          toast.success(
            "Pembayaran diproses. Status VIP akan diperbarui otomatis."
          )
        }

        router.refresh()
        return
      }

      if (provider === "xendit") {
        const url = payment.invoice_url || payment.redirect_url

        if (!url) {
          throw new Error("URL invoice Xendit tidak tersedia.")
        }

        window.location.href = url
        return
      }
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan. Silakan coba lagi.")
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmPending = async () => {
    if (!pendingMembership) {
      return
    }

    setError(null)
    setConfirmingPending(true)

    try {
      const confirmed = await confirmMembership({
        membershipId: pendingMembership.id,
        reference: pendingMembership.payment_reference ?? undefined,
      })

      if (confirmed.unauthorized) {
        toast.error("Sesi Anda berakhir", {
          description: confirmed.message,
        })
        router.push(`/${countryCode}/account`)
        return
      }

      if (confirmed.activated) {
        toast.success("Pembayaran terkonfirmasi — VIP kamu aktif!")
        router.refresh()
      } else {
        setError(
          confirmed.message ||
            "Pembayaran belum terdeteksi. Selesaikan pembayaran terlebih dahulu."
        )
      }
    } catch (err: any) {
      setError(err?.message || "Gagal mengonfirmasi pembayaran.")
    } finally {
      setConfirmingPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {pendingMembership ? (
        <div
          className="flex flex-col gap-3 rounded-2xl border px-4 py-4 small:flex-row small:items-center small:justify-between"
          style={{ borderColor: `${BRAND_GOLD}55`, backgroundColor: "#FDF3DE" }}
        >
          <div>
            <p className="text-sm font-semibold" style={{ color: "#8A6414" }}>
              Pembayaran VIP menunggu konfirmasi
            </p>
            <p className="text-xs text-[#8A6414]/80">
              Referensi: {pendingMembership.payment_reference ?? "-"}
            </p>
          </div>
          <Button
            size="small"
            variant="secondary"
            className="!rounded-full !border-[#0F3B59] !bg-white !text-[#0F3B59] !shadow-none hover:!bg-[#0F3B59] hover:!text-white"
            isLoading={confirmingPending}
            onClick={handleConfirmPending}
            data-testid="membership-confirm-pending-button"
          >
            Konfirmasi pembayaran
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <span
          className="text-[11px] font-semibold uppercase tracking-[0.18em]"
          style={{ color: BRAND_NAVY }}
        >
          Metode pembayaran
        </span>
        <div className="grid grid-cols-1 gap-2.5">
          {PROVIDERS.map((item) => {
            const selected = provider === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setProvider(item.id)}
                className="flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors"
                style={{
                  borderColor: selected ? BRAND_GOLD : "#E2E8F0",
                  backgroundColor: selected ? "#FDF3DE" : "#FFFFFF",
                }}
                data-testid={`membership-provider-${item.id}`}
              >
                <span
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                  style={{
                    borderColor: selected ? BRAND_GOLD : "#CBD5E1",
                  }}
                >
                  {selected ? (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: BRAND_GOLD }}
                    />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span
                    className="block text-sm font-semibold"
                    style={{ color: BRAND_NAVY }}
                  >
                    {item.label}
                  </span>
                  <span className="block text-xs text-[#5B7080]">
                    {item.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-[#B42318]" data-testid="membership-error">
          {error}
        </p>
      ) : null}

      <Button
        size="large"
        className={BRAND_ACTION_BUTTON}
        isLoading={loading}
        onClick={handleSubscribe}
        data-testid="membership-subscribe-button"
      >
        {isAuthenticated ? "Gabung VIP Sekarang" : "Masuk untuk Gabung VIP"}
      </Button>

      {!isAuthenticated ? (
        <p className="text-center text-xs text-[#5B7080]">
          Kamu perlu masuk ke akun Norda terlebih dahulu sebelum bergabung.
        </p>
      ) : null}
    </div>
  )
}

export default MembershipSubscribe
