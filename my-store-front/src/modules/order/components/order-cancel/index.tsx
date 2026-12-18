"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useRouter } from "next/navigation"
import { useState } from "react"

import Modal from "@modules/common/components/modal"
import { format, useTranslations } from "@lib/context/locale-context"
import { cancelOrder } from "@lib/data/orders"
import { isOrderCancellable } from "@lib/util/order-status"

type OrderCancelProps = {
  order: HttpTypes.StoreOrder
}

const formatGlobalOrderId = (order: HttpTypes.StoreOrder) => {
  const date = order.created_at ? new Date(order.created_at) : null
  const ymd =
    date && !Number.isNaN(date.getTime())
      ? `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(
          date.getUTCDate()
        ).padStart(2, "0")}`
      : "UNKNOWNDATE"
  const rawId = String(order.id || order.display_id || "UNKNOWN")
    .replace(/^order_/i, "")
    .toUpperCase()
  return `ORD-${ymd}-${rawId}`
}

const Spinner = () => (
  <svg
    className="h-4 w-4 animate-spin"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeOpacity="0.25"
    />
    <path
      d="M21 12a9 9 0 0 0-9-9"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
)

/**
 * Customer self-cancel panel. Rendered only while the order is still
 * cancellable (awaiting payment / processing). The button opens a short
 * confirmation modal, then posts to the backend cancel route and refreshes
 * the server data so the persisted "Dibatalkan" status shows immediately.
 */
const OrderCancel = ({ order }: OrderCancelProps) => {
  const t = useTranslations()
  const router = useRouter()
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOrderCancellable(order)) {
    return null
  }

  const closeModal = () => {
    if (submitting) {
      return
    }
    setModalOpen(false)
    setError(null)
  }

  const handleCancel = async () => {
    setSubmitting(true)
    setError(null)

    const result = await cancelOrder(order.id)

    if (!result.success) {
      setError(result.error)
      setSubmitting(false)
      return
    }

    setModalOpen(false)
    setSubmitting(false)
    // Re-fetch the server-rendered order so the "Dibatalkan" badge + timeline
    // appear and this panel unmounts (the order is no longer cancellable).
    router.refresh()
  }

  return (
    <section className="brand-card" data-testid="order-cancel-section">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="brand-eyebrow">{t.order.cancelEyebrow}</span>
          <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
            {t.order.cancelTitle}
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-6 text-[#5B7080]">
            {t.order.cancelBody}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] shrink-0 rounded-full border border-[#991B1B]/30 bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#991B1B] transition-colors hover:border-[#991B1B] hover:bg-[#991B1B] hover:text-white"
          data-testid="order-cancel-button"
        >
          {t.order.cancelTitle}
        </button>
      </div>

      <Modal
        isOpen={modalOpen}
        close={closeModal}
        size="small"
        data-testid="order-cancel-modal"
      >
        <Modal.Title>{t.order.cancelModalTitle}</Modal.Title>
        <Modal.Body>
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[#5B7080]">
              {format(t.order.cancelModalBody, {
                id: formatGlobalOrderId(order),
              })}
            </p>
            <p className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs leading-5 text-[#1E3A5F]">
              {t.order.cancelModalRefundNote}
            </p>

            {error && (
              <p
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs leading-5 text-[#991B1B]"
                data-testid="order-cancel-error"
              >
                {error}
              </p>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            onClick={closeModal}
            disabled={submitting}
            className="min-h-[40px] rounded-full border border-[#E2E8F0] bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5B7080] transition-colors hover:border-[#0F3B59] hover:text-[#0F3B59] disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="order-cancel-dismiss"
          >
            {t.common.back}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={submitting}
            className={clx(
              "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors",
              submitting
                ? "cursor-not-allowed bg-[#991B1B]/60"
                : "bg-[#991B1B] hover:bg-[#7F1D1D]"
            )}
            data-testid="order-cancel-confirm"
          >
            {submitting && <Spinner />}
            {submitting ? t.order.cancelling : t.order.yesCancel}
          </button>
        </Modal.Footer>
      </Modal>
    </section>
  )
}

export default OrderCancel
