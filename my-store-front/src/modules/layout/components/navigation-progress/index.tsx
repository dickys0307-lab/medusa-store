"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"

import { BRAND_GOLD } from "@lib/brand"

/**
 * Thin top progress bar shown while an internal navigation is in flight.
 *
 * Next.js App Router exposes no router-events API, so we derive the state from
 * two signals: a capture-phase click on any internal link starts the bar, and a
 * change of `usePathname()` (the route actually committing) finishes it. A
 * safety timer guarantees the bar can never stay stuck on screen.
 */
export default function NavigationProgress() {
  const pathname = usePathname()
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)

  const visibleRef = useRef(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimers = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const start = useCallback(() => {
    if (visibleRef.current) {
      return
    }

    clearTimers()
    visibleRef.current = true
    setVisible(true)
    setProgress(10)

    // Ease towards 90% while we wait for the new route to commit.
    intervalRef.current = setInterval(() => {
      setProgress((current) =>
        current >= 90 ? current : current + Math.max((90 - current) * 0.12, 1)
      )
    }, 200)

    // Hard ceiling so a cancelled/failed navigation never leaves a stuck bar.
    timerRef.current = setTimeout(() => {
      clearTimers()
      visibleRef.current = false
      setProgress(100)
      timerRef.current = setTimeout(() => setVisible(false), 280)
    }, 10000)
  }, [clearTimers])

  const finish = useCallback(() => {
    if (!visibleRef.current) {
      return
    }

    clearTimers()
    visibleRef.current = false
    setProgress(100)
    timerRef.current = setTimeout(() => setVisible(false), 280)
  }, [clearTimers])

  // A committed route change means the navigation is done.
  useEffect(() => {
    finish()
  }, [pathname, finish])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }

      const anchor = (event.target as HTMLElement | null)?.closest?.(
        "a[href]"
      ) as HTMLAnchorElement | null

      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return
      }

      const href = anchor.getAttribute("href")
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
      ) {
        return
      }

      // Only same-origin navigations; skip links to the page we are already on.
      if (anchor.origin !== window.location.origin) {
        return
      }

      if (anchor.href === window.location.href) {
        return
      }

      start()
    }

    document.addEventListener("click", onClick, true)

    return () => {
      document.removeEventListener("click", onClick, true)
      clearTimers()
    }
  }, [start, clearTimers])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[3px]"
    >
      <div
        className="h-full rounded-r-full transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: visible ? 1 : 0,
          background: `linear-gradient(90deg, ${BRAND_GOLD}, #F2C94C)`,
          boxShadow: `0 0 10px ${BRAND_GOLD}`,
        }}
      />
    </div>
  )
}
