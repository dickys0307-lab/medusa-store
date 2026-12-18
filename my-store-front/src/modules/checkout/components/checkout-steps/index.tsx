"use client"

import { clx } from "@medusajs/ui"
import { useSearchParams } from "next/navigation"

import { useTranslations } from "@lib/context/locale-context"

const CheckoutSteps = () => {
  const t = useTranslations()
  const searchParams = useSearchParams()
  const currentStep = searchParams.get("step") ?? "address"
  const STEPS = [
    { key: "address", label: t.checkout.stepAddress },
    { key: "delivery", label: t.checkout.stepDelivery },
    { key: "payment", label: t.checkout.stepPayment },
    { key: "review", label: t.checkout.stepReview },
  ]
  const activeIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.key === currentStep)
  )

  return (
    <ol className="flex w-full items-center gap-1 overflow-x-auto pb-1 small:w-auto small:gap-1.5">
      {STEPS.map((step, index) => {
        const isActive = index === activeIndex
        const isCompleted = index < activeIndex

        return (
          <li
            key={step.key}
            className="flex shrink-0 items-center gap-1.5 small:gap-2"
          >
            <span
              className={clx(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-all duration-300",
                isCompleted
                  ? "border-[#0F3B59] bg-[#0F3B59] text-white"
                  : isActive
                  ? "border-[#DBA12C] bg-[#DBA12C] text-[#0F3B59] ring-4 ring-[#DBA12C]/20"
                  : "border-[#E2E8F0] bg-white text-[#8AA0AE]"
              )}
            >
              {isCompleted ? "\u2713" : index + 1}
            </span>
            <span
              className={clx(
                "whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors duration-300",
                isActive || isCompleted ? "text-[#0F3B59]" : "text-[#8AA0AE]"
              )}
            >
              {step.label}
            </span>
            {index < STEPS.length - 1 ? (
              <span
                className={clx(
                  "mx-0.5 h-px w-4 transition-colors duration-300 small:w-6",
                  isCompleted ? "bg-[#0F3B59]" : "bg-[#E2E8F0]"
                )}
              />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

export default CheckoutSteps
