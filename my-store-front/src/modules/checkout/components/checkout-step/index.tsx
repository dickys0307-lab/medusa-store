"use client"

import { CheckCircleSolid } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import React from "react"

import { format } from "@lib/i18n"
import { useTranslations } from "@lib/context/locale-context"

type CheckoutStepProps = {
  step: number
  title: string
  isOpen: boolean
  isCompleted?: boolean
  onEdit?: () => void
  children?: React.ReactNode
  summary?: React.ReactNode
  "data-testid"?: string
}

const CheckoutStep = ({
  step,
  title,
  isOpen,
  isCompleted,
  onEdit,
  children,
  summary,
  "data-testid": dataTestId,
}: CheckoutStepProps) => {
  const t = useTranslations()
  return (
    <section
      className={clx(
        "overflow-hidden rounded-2xl border bg-white transition-all duration-300",
        isOpen
          ? "border-[#0F3B59]/30 shadow-[0_28px_70px_-50px_rgba(15,59,89,0.55)] ring-1 ring-[#DBA12C]/30"
          : "border-[#E2E8F0] hover:border-[#0F3B59]/25 hover:shadow-[0_20px_50px_-44px_rgba(15,59,89,0.45)]"
      )}
      data-testid={dataTestId}
    >
      {isOpen ? (
        <div className="h-1 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
      ) : null}

      <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center gap-3.5">
          <span
            className={clx(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-all duration-300",
              isCompleted
                ? "border-[#0F3B59] bg-[#0F3B59] text-white"
                : isOpen
                ? "border-[#DBA12C] bg-[#DBA12C] text-[#0F3B59] ring-4 ring-[#DBA12C]/20"
                : "border-[#E2E8F0] bg-white text-[#8AA0AE]"
            )}
          >
            {isCompleted ? <CheckCircleSolid className="h-4 w-4" /> : step}
          </span>
          <div>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.2em] text-[#8AA0AE]">
              {format(t.checkout.stepLabel, { step })}
            </span>
            <h2 className="mt-0.5 text-base font-semibold text-[#0F3B59] sm:text-lg">
              {title}
            </h2>
          </div>
        </div>

        {!isOpen && onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#0F3B59]/20 bg-white px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
            data-testid="checkout-step-edit-button"
          >
            {t.common.edit}
            <span aria-hidden>&#8594;</span>
          </button>
        ) : isOpen ? (
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-[#FDF3DE] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8A6414] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
            {t.checkout.inProgress}
          </span>
        ) : null}
      </div>

      {isOpen || summary ? (
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          {isOpen ? (
            children
          ) : (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FBFDFE] p-4">
              {summary}
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}

export default CheckoutStep
