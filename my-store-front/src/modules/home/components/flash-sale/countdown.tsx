"use client"

import { useEffect, useState } from "react"

import { BRAND_NAVY } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"

type Remaining = {
  hours: number
  minutes: number
  seconds: number
  ended: boolean
}

const getRemaining = (target: number): Remaining => {
  const diff = Math.max(target - Date.now(), 0)
  const totalSeconds = Math.floor(diff / 1000)

  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    ended: diff <= 0,
  }
}

const pad = (value: number) => value.toString().padStart(2, "0")

/**
 * Live countdown to the soonest active flash sale end. Rendered only when the
 * backend returns a real `ends_at`, so the storefront never invents urgency.
 * The first paint is intentionally empty to avoid a server/client hydration
 * mismatch (server time differs from the visitor's clock).
 */
export default function FlashSaleCountdown({ endsAt }: { endsAt: string }) {
  const t = useTranslations()
  const target = new Date(endsAt).getTime()
  const [remaining, setRemaining] = useState<Remaining | null>(null)

  useEffect(() => {
    if (!Number.isFinite(target)) {
      return
    }

    setRemaining(getRemaining(target))
    const timer = setInterval(() => setRemaining(getRemaining(target)), 1000)
    return () => clearInterval(timer)
  }, [target])

  if (!Number.isFinite(target)) {
    return null
  }

  const units = [
    { label: t.home.countdownHours, value: pad(remaining?.hours ?? 0) },
    { label: t.home.countdownMinutes, value: pad(remaining?.minutes ?? 0) },
    { label: t.home.countdownSeconds, value: pad(remaining?.seconds ?? 0) },
  ]

  return (
    <div
      className="flex h-9 items-center gap-1.5"
      aria-label={t.home.countdownAria}
    >
      {units.map((unit, index) => (
        <div key={unit.label} className="flex items-center gap-1.5">
          {index > 0 && (
            <span
              className="pb-[11px] text-[11px] font-semibold leading-none"
              style={{ color: "#FFFFFF" }}
              aria-hidden
            >
              :
            </span>
          )}
          <div className="flex flex-col items-center">
            <span
              className="inline-flex h-[26px] min-w-[28px] items-center justify-center rounded-[7px] bg-white text-[11px] font-semibold leading-none tabular-nums"
              style={{ color: BRAND_NAVY }}
            >
              {unit.value}
            </span>
            <span
              className="mt-[3px] text-[7px] uppercase leading-none tracking-[0.12em]"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              {unit.label}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
