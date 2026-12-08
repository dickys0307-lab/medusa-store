"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useEffect, useState } from "react"

import { getOrderTracking } from "@lib/data/order-tracking"
import {
  formatTrackingDate,
  getCourierLabel,
  type OrderTrackingResult,
} from "@lib/util/order-tracking"
import { getCustomerOrderStatus } from "@lib/util/order-status"

type OrderTrackingProps = {
  order: HttpTypes.StoreOrder
}

const PackageIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" />
  </svg>
)

const CopyIcon = ({ copied }: { copied: boolean }) =>
  copied ? (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 13l4 4L19 7" />
    </svg>
  ) : (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )

const ExternalIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <path d="M15 3h6v6M10 14 21 3" />
  </svg>
)

const PanelSkeleton = () => (
  <div className="flex flex-col gap-4" data-testid="order-tracking-loading">
    <div className="brand-skeleton h-5 w-1/3" />
    <div className="brand-skeleton h-11 w-full rounded-xl" />
    <div className="brand-skeleton h-4 w-2/3" />
    <div className="brand-skeleton h-4 w-1/2" />
  </div>
)

const emptyStateMessage = (
  status: ReturnType<typeof getCustomerOrderStatus>,
  fallback: string | null
): string => {
  switch (status) {
    case "to_pay":
      return "Resi akan tampil di sini setelah pembayaran selesai dan pesanan dikirim."
    case "processing":
      return "Pesananmu sedang kami siapkan. Nomor resi akan muncul begitu paket diserahkan ke kurir."
    case "canceled":
      return "Pesanan ini dibatalkan sehingga tidak memiliki nomor resi."
    case "refunded":
      return "Pesanan ini dikembalikan sehingga tidak memiliki nomor resi."
    default:
      return fallback ?? "Nomor resi belum tersedia untuk pesanan ini."
  }
}

const OrderTracking = ({ order }: OrderTrackingProps) => {
  const [tracking, setTracking] = useState<OrderTrackingResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const status = getCustomerOrderStatus(order)

  useEffect(() => {
    let active = true

    setLoading(true)
    getOrderTracking(order.id)
      .then((result) => {
        if (active) {
          setTracking(result)
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [order.id])

  const handleCopy = async () => {
    const value = tracking?.tracking_number
    if (!value) {
      return
    }

    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const courierLabel = getCourierLabel(
    tracking?.courier_code,
    tracking?.courier_name
  )

  const hasTracking = Boolean(tracking?.available && tracking?.tracking_number)
  const timeline = tracking?.manifests ?? []

  return (
    <section className="brand-card" data-testid="order-tracking-section">
      <span className="brand-eyebrow">Pengiriman</span>
      <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
        Lacak pesanan
      </h2>

      <div className="mt-5">
        {loading ? (
          <PanelSkeleton />
        ) : !hasTracking ? (
          <div
            className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-5 py-6"
            data-testid="order-tracking-empty"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF1F7] text-[#0F3B59]">
              <PackageIcon />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#0F3B59]">
                Belum ada nomor resi
              </p>
              <p className="mt-1 text-sm leading-6 text-[#5B7080]">
                {emptyStateMessage(status, tracking?.message ?? null)}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5" data-testid="order-tracking-content">
            {/* Courier + status */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
                  Kurir / Layanan
                </span>
                <p
                  className="text-sm font-semibold text-[#0F3B59]"
                  data-testid="tracking-courier"
                >
                  {courierLabel}
                  {tracking?.service ? ` · ${tracking.service}` : ""}
                </p>
              </div>

              <span
                className={clx(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
                  tracking?.delivered
                    ? "bg-[#DCFCE7] text-[#166534]"
                    : "bg-[#EDE9FE] text-[#5B21B6]"
                )}
                data-testid="tracking-status"
              >
                <span
                  className={clx(
                    "h-1.5 w-1.5 rounded-full",
                    tracking?.delivered ? "bg-[#16A34A]" : "bg-[#7C3AED]"
                  )}
                  aria-hidden
                />
                {tracking?.delivered ? "Terkirim" : "Dikirim"}
              </span>
            </div>

            {/* Resi + actions */}
            <div
              className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              data-testid="tracking-waybill"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
                  Nomor Resi
                </span>
                <p className="truncate font-mono text-sm font-semibold tracking-wide text-[#0F3B59]">
                  {tracking?.tracking_number}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#0F3B59]/25 bg-white px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
                  data-testid="copy-tracking-button"
                >
                  <CopyIcon copied={copied} />
                  {copied ? "Tersalin" : "Salin Resi"}
                </button>

                {tracking?.tracking_url && (
                  <a
                    href={tracking.tracking_url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#0F3B59] px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#0B2E45]"
                    data-testid="external-tracking-link"
                  >
                    <ExternalIcon />
                    Lacak di Web Kurir
                  </a>
                )}
              </div>
            </div>

            {/* Live status / manifests */}
            {timeline.length > 0 ? (
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
                  Riwayat Pelacakan
                </span>
                <ol className="mt-3 flex flex-col" data-testid="tracking-timeline">
                  {timeline.map((manifest, index) => {
                    const isLatest = index === 0
                    const isLast = index === timeline.length - 1
                    return (
                      <li key={`${manifest.date}-${index}`} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={clx(
                              "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4",
                              isLatest
                                ? "bg-[#0F3B59] ring-[#0F3B59]/10"
                                : "bg-[#CBD5E1] ring-transparent"
                            )}
                            aria-hidden
                          />
                          {!isLast && (
                            <span
                              className="my-1 w-px flex-1 bg-[#E2E8F0]"
                              aria-hidden
                            />
                          )}
                        </div>
                        <div className={clx("pb-4", isLast && "pb-0")}>
                          <p
                            className={clx(
                              "text-sm leading-6",
                              isLatest
                                ? "font-semibold text-[#0F3B59]"
                                : "text-[#334155]"
                            )}
                          >
                            {manifest.description || "Perjalanan paket"}
                          </p>
                          {manifest.location && (
                            <p className="text-xs text-[#5B7080]">
                              {manifest.location}
                            </p>
                          )}
                          {manifest.date && (
                            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                              {formatTrackingDate(manifest.date)}
                            </p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <p className="text-sm leading-6 text-[#5B7080]">
                  {tracking?.message ??
                    "Riwayat pelacakan belum tersedia. Status terbaru mungkin belum diindeks oleh kurir — coba lagi beberapa saat atau lacak lewat web kurir."}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export default OrderTracking
