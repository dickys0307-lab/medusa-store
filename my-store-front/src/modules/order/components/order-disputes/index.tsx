"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useEffect, useState } from "react"

import { listOrderDisputes } from "@lib/data/disputes"
import { format, useTranslations } from "@lib/context/locale-context"
import { convertToLocale } from "@lib/util/money"
import {
  DISPUTE_STATUS_LABEL,
  DISPUTE_TYPE_LABEL,
  DISPUTE_RESOLUTION_LABEL,
  getDisputeEligibility,
  getDisputeItemCount,
  getDisputeReasonLabel,
  getDisputeStatusBadgeClass,
  getDisputeStatusDotClass,
  getRefundMethodLabel,
  isDisputeActive,
  formatDisputeDate,
  type DisputeEvidence,
  type DisputeResolution,
  type OrderDispute,
} from "@lib/util/dispute"

import DisputeForm from "./dispute-form"

type OrderDisputesProps = {
  order: HttpTypes.StoreOrder
}

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"

const resolveEvidenceUrl = (url: string): string => {
  if (!url) {
    return url
  }
  if (/^https?:\/\//i.test(url)) {
    return url
  }
  return `${BACKEND_URL}${url.startsWith("/") ? "" : "/"}${url}`
}

const ShieldIcon = () => (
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
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
)

const PanelSkeleton = () => (
  <div className="flex flex-col gap-4" data-testid="order-disputes-loading">
    <div className="brand-skeleton h-5 w-1/3" />
    <div className="brand-skeleton h-11 w-full rounded-xl" />
    <div className="brand-skeleton h-4 w-2/3" />
  </div>
)

const DisputeStatusPill = ({ status }: { status: OrderDispute["status"] }) => (
  <span
    className={clx(
      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
      getDisputeStatusBadgeClass(status)
    )}
    data-testid={`dispute-status-${status}`}
  >
    <span
      className={clx("h-1.5 w-1.5 rounded-full", getDisputeStatusDotClass(status))}
      aria-hidden
    />
    {DISPUTE_STATUS_LABEL[status]}
  </span>
)

const EvidenceThumbs = ({ evidence }: { evidence: DisputeEvidence[] }) => {
  const t = useTranslations()
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {evidence.map((entry, index) => {
        const url = resolveEvidenceUrl(entry.url)
        const isVideo =
          entry.kind === "video" || /\.(mp4|mov|webm)$/i.test(entry.url)
        return (
          <a
            key={`${entry.url}-${index}`}
            href={url}
            target="_blank"
            rel="noreferrer noopener"
            className="h-16 w-16 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
            data-testid="dispute-evidence-thumb"
          >
            {isVideo ? (
              <span className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5B7080]">
                {t.order.videoLabel}
              </span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt={entry.filename ?? t.order.evidenceAlt}
                className="h-full w-full object-cover"
              />
            )}
          </a>
        )
      })}
    </div>
  )
}

const DisputeCard = ({
  dispute,
  currencyCode,
}: {
  dispute: OrderDispute
  currencyCode: string
}) => {
  const t = useTranslations()
  const reasonLabel = getDisputeReasonLabel(dispute.type, dispute.reason_code)
  const itemCount = getDisputeItemCount(dispute)
  const evidence = dispute.evidence ?? []
  const resolution = dispute.resolution as DisputeResolution | null

  return (
    <div
      className="rounded-xl border border-[#E2E8F0] bg-white p-5"
      data-testid={`dispute-card-${dispute.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[#0F3B59]">
            {DISPUTE_TYPE_LABEL[dispute.type]}
          </span>
          {dispute.is_cod && (
            <span className="brand-badge-gold">COD</span>
          )}
        </div>
        <DisputeStatusPill status={dispute.status} />
      </div>

      <p className="mt-1 text-xs text-[#5B7080]">
        {format(t.order.submittedAt, {
          date: formatDisputeDate(dispute.created_at),
        })}
      </p>

      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-xs xsmall:grid-cols-2">
        {resolution && (
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
              {t.order.resolutionLabel}
            </dt>
            <dd className="text-[#0F3B59]">{DISPUTE_RESOLUTION_LABEL[resolution]}</dd>
          </div>
        )}
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
            {t.order.itemLabel}
          </dt>
          <dd className="text-[#0F3B59]">
            {itemCount > 0
              ? `${itemCount} ${itemCount === 1 ? t.order.itemOne : t.order.itemMany}`
              : t.order.entireOrder}
          </dd>
        </div>
        {reasonLabel && (
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
              {t.order.reasonLabel}
            </dt>
            <dd className="text-[#0F3B59]">{reasonLabel}</dd>
          </div>
        )}
        {typeof dispute.refund_amount === "number" && dispute.refund_amount > 0 && (
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
              {t.order.refundedLabel}
            </dt>
            <dd className="font-semibold text-[#166534]">
              {convertToLocale({
                amount: dispute.refund_amount,
                currency_code: dispute.currency_code || currencyCode,
              })}
              <span className="ml-1 font-normal text-[#5B7080]">
                · {getRefundMethodLabel(dispute.refund_method)}
              </span>
            </dd>
          </div>
        )}
      </dl>

      {dispute.reason_detail && (
        <p className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs leading-5 text-[#5B7080]">
          {dispute.reason_detail}
        </p>
      )}

      {evidence.length > 0 && <EvidenceThumbs evidence={evidence} />}

      {dispute.rejection_reason && (
        <p className="mt-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs leading-5 text-[#991B1B]">
          {format(t.order.rejectedPrefix, { reason: dispute.rejection_reason })}
        </p>
      )}

      {dispute.admin_note && (
        <p className="mt-3 rounded-lg border border-[#E0E7FF] bg-[#EEF2FF] px-3 py-2 text-xs leading-5 text-[#3730A3]">
          {format(t.order.adminNotePrefix, { note: dispute.admin_note })}
        </p>
      )}
    </div>
  )
}

const OrderDisputes = ({ order }: OrderDisputesProps) => {
  const t = useTranslations()
  const [disputes, setDisputes] = useState<OrderDispute[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [isCod, setIsCod] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [justSubmitted, setJustSubmitted] = useState(false)

  const eligibility = getDisputeEligibility(order)

  useEffect(() => {
    let active = true
    setLoading(true)

    listOrderDisputes(order.id)
      .then((result) => {
        if (!active) {
          return
        }
        setDisputes(result.disputes)
        setIsCod(result.is_cod)
        setMessage(result.message ?? null)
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

  const hasActiveDispute = disputes.some((dispute) => isDisputeActive(dispute.status))

  const handleSubmitted = (dispute: OrderDispute) => {
    setDisputes((prev) => [dispute, ...prev])
    setFormOpen(false)
    setJustSubmitted(true)
    setMessage(null)
  }

  const canOpenForm = eligibility.eligible && !hasActiveDispute

  return (
    <section className="brand-card" data-testid="order-disputes-section">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="brand-eyebrow">{t.order.helpEyebrow}</span>
          <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
            {t.order.disputesTitle}
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-6 text-[#5B7080]">
            {t.order.disputesIntro}
          </p>
        </div>

        {!loading && (
          <button
            type="button"
            disabled={!canOpenForm}
            onClick={() => setFormOpen(true)}
            className={clx(
              "min-h-[44px] shrink-0 rounded-full px-5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
              canOpenForm
                ? "bg-[#0F3B59] text-white hover:bg-[#0B2E45]"
                : "cursor-not-allowed bg-[#0F3B59]/15 text-[#0F3B59]/50"
            )}
            data-testid="dispute-open-button"
          >
            {t.order.openDispute}
          </button>
        )}
      </div>

      <div className="mt-5">
        {loading ? (
          <PanelSkeleton />
        ) : (
          <>
            {justSubmitted && (
              <div
                className="mb-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs leading-5 text-[#166534]"
                data-testid="dispute-success-banner"
              >
                {t.order.disputeSubmitted}
              </div>
            )}

            {!canOpenForm && !hasActiveDispute && !eligibility.eligible && (
              <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs leading-5 text-[#5B7080]">
                {eligibility.reason}
              </p>
            )}

            {hasActiveDispute && (
              <p
                className="mb-4 rounded-xl border border-[#E0E7FF] bg-[#EEF2FF] px-4 py-3 text-xs leading-5 text-[#3730A3]"
                data-testid="dispute-active-notice"
              >
                {t.order.disputeActiveNotice}
              </p>
            )}

            {disputes.length === 0 ? (
              <div
                className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-5 py-6"
                data-testid="order-disputes-empty"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF1F7] text-[#0F3B59]">
                  <ShieldIcon />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#0F3B59]">
                    {t.order.noDisputesTitle}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-[#5B7080]">
                    {eligibility.eligible
                      ? t.order.noDisputesEligible
                      : eligibility.reason}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {message && (
                  <p className="text-xs text-[#5B7080]">{message}</p>
                )}
                {disputes.map((dispute) => (
                  <DisputeCard
                    key={dispute.id}
                    dispute={dispute}
                    currencyCode={order.currency_code}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {formOpen && canOpenForm && (
        <DisputeForm
          order={order}
          isCod={isCod}
          onClose={() => setFormOpen(false)}
          onSubmitted={handleSubmitted}
        />
      )}
    </section>
  )
}

export default OrderDisputes
