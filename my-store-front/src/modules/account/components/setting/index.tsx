"use client"

import { useState } from "react"
import { clx } from "@medusajs/ui"

import { BRAND_GOLD, BRAND_NAVY, BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"
import { useLocale } from "@lib/context/locale-context"
import { LOCALE_LABELS, SUPPORTED_LOCALES, type Locale } from "@lib/i18n/config"
import { format } from "@lib/i18n"

/**
 * Account → Settings. Currently exposes the storefront language switch; the
 * layout is intentionally a set of stacked "setting sections" so future account
 * preferences can be dropped in without touching the page shell.
 *
 * The Norda brand name is intentionally never localised — only UI copy changes.
 */
export default function Setting() {
  const { locale, t, setLocale, isPending } = useLocale()
  const [confirmed, setConfirmed] = useState<Locale | null>(null)

  const handleSelect = (next: Locale) => {
    if (next === locale) {
      return
    }
    setLocale(next)
    setConfirmed(next)
  }

  return (
    <div className="flex flex-col gap-8" data-testid="setting-page-wrapper">
      <header className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">{t.setting.title}</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          {t.setting.languageTitle}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          {t.setting.languageHint}
        </p>
      </header>

      <section
        className="brand-card flex flex-col gap-5"
        data-testid="setting-language-section"
      >
        <div className="flex items-center justify-between gap-4">
          <span
            className="text-xsmall-regular uppercase tracking-[0.24em]"
            style={{ color: BRAND_NAVY }}
          >
            {t.setting.language}
          </span>
          <span className="text-xs" style={{ color: BRAND_SLATE }}>
            {t.setting.current}: {LOCALE_LABELS[locale]}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label={t.setting.language}
          className="grid grid-cols-1 gap-3 xsmall:grid-cols-2"
        >
          {SUPPORTED_LOCALES.map((code) => {
            const active = code === locale
            return (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelect(code)}
                disabled={isPending && active}
                data-testid={`setting-language-${code}`}
                className={clx(
                  "group flex items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-left transition-all duration-200",
                  active
                    ? "border-[#0F3B59] bg-[#EAF1F7] shadow-[0_18px_40px_-32px_rgba(15,59,89,0.6)]"
                    : "border-[#E2E8F0] bg-white hover:border-[#0F3B59]/40 hover:bg-[#F8FAFC]"
                )}
              >
                <span className="flex flex-col">
                  <span
                    className="text-sm font-semibold text-[#0F3B59]"
                    style={{ color: BRAND_NAVY }}
                  >
                    {LOCALE_LABELS[code]}
                  </span>
                  <span className="text-xs" style={{ color: BRAND_SLATE }}>
                    {code === "id" ? "Bahasa Indonesia" : "English"}
                  </span>
                </span>

                <span className="flex items-center gap-3">
                  {active && (
                    <span
                      className="rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
                      style={{
                        backgroundColor: "#FDF3DE",
                        color: "#8A6414",
                      }}
                    >
                      {t.setting.active}
                    </span>
                  )}
                  <span
                    className={clx(
                      "flex h-5 w-5 items-center justify-center rounded-full border transition-colors",
                      active ? "border-transparent" : "border-[#E2E8F0]"
                    )}
                    style={active ? { backgroundColor: BRAND_GOLD } : undefined}
                    aria-hidden
                  >
                    {active && (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke={BRAND_NAVY}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2.5 6.2 5 8.7l4.5-5.4" />
                      </svg>
                    )}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        {confirmed && (
          <p
            className="flex items-center gap-2 rounded-xl border px-4 py-3 text-sm"
            style={{
              borderColor: BRAND_WARM_GRAY,
              backgroundColor: "#FDF3DE",
              color: "#8A6414",
            }}
            data-testid="setting-language-feedback"
          >
            <span
              className="h-1.5 w-1.5 rounded-circle"
              style={{ backgroundColor: BRAND_GOLD }}
            />
            {format(t.setting.saved, { language: LOCALE_LABELS[confirmed] })}
          </p>
        )}
      </section>

      <section
        className="rounded-2xl border border-dashed px-5 py-4 text-sm"
        style={{ borderColor: BRAND_WARM_GRAY, color: BRAND_SLATE }}
      >
        {t.setting.moreComing}
      </section>
    </div>
  )
}
