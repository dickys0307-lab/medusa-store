"use client"

import React from "react"

import {
  BRAND_GOLD,
  BRAND_NAVY,
  BRAND_SLATE,
  BRAND_WARM_GRAY,
  STOREFRONT_NAME,
} from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"

/**
 * Split-screen shell shared by the login and sign up pages.
 * Brand panel on the left, form card on the right.
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  const t = useTranslations()
  const HIGHLIGHTS = [
    t.auth.highlightTrackOrders,
    t.auth.highlightFasterCheckout,
    t.auth.highlightEarlyAccess,
  ]
  return (
    <div className="bg-white">
      <div className="content-container pb-8 pt-4 small:pb-14 small:pt-8">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 small:grid-cols-2">
          {/* Brand panel */}
          <aside
            className="relative hidden overflow-hidden rounded-large border p-10 small:flex small:flex-col small:justify-between"
            style={{ borderColor: BRAND_WARM_GRAY, backgroundColor: "#FBFAF8" }}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-circle opacity-60"
              style={{ backgroundColor: BRAND_WARM_GRAY }}
            />
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-10 right-10 h-2.5 w-2.5 rounded-circle"
              style={{ backgroundColor: BRAND_GOLD }}
            />

            <div className="relative flex flex-col gap-y-4">
              <span
                className="inline-flex items-center gap-3 text-xsmall-regular uppercase tracking-[0.3em]"
                style={{ color: BRAND_NAVY }}
              >
                <span
                  className="h-px w-8"
                  style={{ backgroundColor: BRAND_GOLD }}
                />
                {eyebrow}
              </span>
              <h2
                className="text-2xl-semi uppercase tracking-[0.22em]"
                style={{ color: BRAND_NAVY }}
              >
                {STOREFRONT_NAME}
              </h2>
              <p className="max-w-xs text-base-regular" style={{ color: BRAND_SLATE }}>
                {t.auth.brandPanelParagraph}
              </p>
            </div>

            <ul className="relative mt-10 flex flex-col gap-y-4">
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-center gap-x-3">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-circle"
                    style={{ backgroundColor: BRAND_GOLD }}
                  />
                  <span className="text-small-regular text-black/70">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </aside>

          {/* Form card */}
          <div className="flex flex-col justify-center">
            <div
              className="w-full rounded-large border bg-white p-7 small:p-9"
              style={{ borderColor: BRAND_WARM_GRAY }}
            >
              <header className="mb-7 flex flex-col gap-y-2">
                <h1 className="text-xl-semi text-black">{title}</h1>
                {subtitle && (
                  <p className="text-small-regular" style={{ color: BRAND_SLATE }}>
                    {subtitle}
                  </p>
                )}
              </header>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Styled text input matching the design system palette. */
export function TextField({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-y-2">
      <span
        className="text-xsmall-regular uppercase tracking-[0.18em]"
        style={{ color: BRAND_SLATE }}
      >
        {label}
      </span>
      <input
        {...props}
        className="h-11 w-full rounded-base border border-[#DBD4CC] bg-white px-4 text-base-regular text-black outline-none transition-all duration-200 placeholder:text-black/30 hover:border-[#7D929E] focus:border-[#0F3B59] focus:ring-4 focus:ring-[#0F3B59]/10"
      />
    </label>
  )
}
