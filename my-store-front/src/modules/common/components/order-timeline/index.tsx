"use client"

import { clx } from "@medusajs/ui"
import { HttpTypes } from "@medusajs/types"

import { useTranslations } from "@lib/context/locale-context"
import {
  getCustomerOrderStatus,
  getOrderTimeline,
  OrderTimelineStepState,
} from "@lib/util/order-status"

type OrderTimelineProps = {
  order: HttpTypes.StoreOrder
}

const CheckIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M5 13l4 4L19 7" />
  </svg>
)

const StepDot = ({ state }: { state: OrderTimelineStepState }) => (
  <span
    className={clx(
      "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
      state === "done" && "border-[#0F3B59] bg-[#0F3B59] text-white",
      state === "current" &&
        "border-[#0F3B59] bg-white text-[#0F3B59] ring-4 ring-[#0F3B59]/10",
      state === "upcoming" && "border-[#E2E8F0] bg-white text-[#94A3B8]"
    )}
  >
    {state === "done" ? (
      <CheckIcon />
    ) : (
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
    )}
  </span>
)

const labelClass = (state: OrderTimelineStepState) =>
  clx(
    "text-[11px] font-semibold tracking-[0.02em]",
    state === "upcoming" ? "text-[#94A3B8]" : "text-[#0F3B59]"
  )

/**
 * Horizontal progress stepper (desktop) + compact vertical timeline (mobile),
 * driven entirely by the shared order-status mapper so it always matches the
 * badge + tab colours.
 */
const OrderTimeline = ({ order }: OrderTimelineProps) => {
  const t = useTranslations()
  const steps = getOrderTimeline(order)
  const status = getCustomerOrderStatus(order)
  const halted = status === "canceled" || status === "refunded"

  return (
    <div data-testid="order-timeline">
      {/* Desktop — horizontal */}
      <ol className="hidden items-start small:flex">
        {steps.map((step, index) => {
          const isFirst = index === 0
          const isLast = index === steps.length - 1
          const lineDone = step.state === "done"

          return (
            <li
              key={step.key}
              className="flex flex-1 flex-col items-center"
              data-testid="timeline-step"
              data-state={step.state}
            >
              <div className="flex w-full items-center">
                <span
                  className={clx(
                    "h-px flex-1",
                    isFirst ? "bg-transparent" : lineDone ? "bg-[#0F3B59]" : "bg-[#E2E8F0]"
                  )}
                  aria-hidden
                />
                <StepDot state={step.state} />
                <span
                  className={clx(
                    "h-px flex-1",
                    isLast ? "bg-transparent" : lineDone ? "bg-[#0F3B59]" : "bg-[#E2E8F0]"
                  )}
                  aria-hidden
                />
              </div>
              <span className={clx("mt-2", labelClass(step.state))}>
                {step.label}
              </span>
            </li>
          )
        })}
      </ol>

      {/* Mobile — vertical */}
      <ol className="flex flex-col small:hidden">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1
          const lineDone = step.state === "done"

          return (
            <li
              key={step.key}
              className="flex gap-3"
              data-testid="timeline-step"
              data-state={step.state}
            >
              <div className="flex flex-col items-center">
                <StepDot state={step.state} />
                {!isLast && (
                  <span
                    className={clx(
                      "my-1 w-px flex-1",
                      lineDone ? "bg-[#0F3B59]" : "bg-[#E2E8F0]"
                    )}
                    aria-hidden
                  />
                )}
              </div>
              <span className={clx("pb-5 pt-1.5", labelClass(step.state))}>
                {step.label}
              </span>
            </li>
          )
        })}
      </ol>

      {halted && (
        <p className="mt-4 text-xs text-[#94A3B8]">
          {status === "canceled"
            ? t.order.timelineCanceled
            : t.order.timelineRefunded}
        </p>
      )}
    </div>
  )
}

export default OrderTimeline
