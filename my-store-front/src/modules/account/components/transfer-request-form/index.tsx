"use client"

import { useActionState } from "react"
import { createTransferRequest } from "@lib/data/orders"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import { useEffect, useState } from "react"
import { format, useTranslations } from "@lib/context/locale-context"

export default function TransferRequestForm() {
  const t = useTranslations()
  const [showSuccess, setShowSuccess] = useState(false)

  const [state, formAction] = useActionState(createTransferRequest, {
    success: false,
    error: null,
    order: null,
  })

  useEffect(() => {
    if (state.success && state.order) {
      setShowSuccess(true)
    }
  }, [state.success, state.order])

  return (
    <div className="flex w-full flex-col gap-y-4">
      <div className="flex flex-col gap-1">
        <span className="brand-eyebrow">{t.account.missingOrder}</span>
        <h3 className="mt-1 text-xl font-semibold text-[#0F3B59]">
          {t.account.orderTransfers}
        </h3>
        <p className="text-sm leading-6 text-[#5B7080]">
          {t.account.orderTransfersHint}
        </p>
      </div>

      <form
        action={formAction}
        className="flex flex-col gap-3 small:flex-row small:items-end"
      >
        <div className="w-full small:max-w-xs">
          <Input label={t.account.orderId} name="order_id" required />
        </div>
        <SubmitButton
          variant="secondary"
          className="w-fit whitespace-nowrap !rounded-circle !border-[#0F3B59] !bg-white !text-[#0F3B59] !shadow-none hover:!bg-[#0F3B59] hover:!text-white"
        >
          {t.account.requestTransfer}
        </SubmitButton>
      </form>

      {!state.success && state.error && (
        <p className="text-sm font-medium text-[#0F3B59]">{state.error}</p>
      )}

      {showSuccess && (
        <div className="flex w-full items-center justify-between gap-4 rounded-xl bg-[#FDF3DE] px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DBA12C] text-white">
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
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-[#8A6414]">
                {format(t.account.transferRequested, {
                  id: state.order?.id,
                })}
              </span>
              <span className="text-xs text-[#8A6414]/80">
                {format(t.account.transferEmailSent, {
                  email: state.order?.email,
                })}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSuccess(false)}
            className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A6414]"
          >
            {t.account.dismiss}
          </button>
        </div>
      )}
    </div>
  )
}
