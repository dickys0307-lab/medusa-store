/**
 * Central language (locale) configuration for the whole storefront.
 *
 * The storefront ships two UI languages: Indonesian (`id`) and English (`en`).
 * The active choice is persisted in a dedicated cookie (readable by both
 * server and client components) and mirrored into `localStorage` so the UI
 * never flickers between languages on first paint.
 */
export const SUPPORTED_LOCALES = ["id", "en"] as const

export type Locale = (typeof SUPPORTED_LOCALES)[number]

/** Safe default when no preference has been saved yet. */
export const DEFAULT_LOCALE: Locale = "id"

/** Cookie that stores the UI language. Readable (not httpOnly) by the client. */
export const LOCALE_COOKIE_NAME = "norda_locale"

/** `localStorage` key mirroring {@link LOCALE_COOKIE_NAME}. */
export const LOCALE_STORAGE_KEY = "norda:locale"

/** Human readable labels — always shown in the language's own name. */
export const LOCALE_LABELS: Record<Locale, string> = {
  id: "Indonesia",
  en: "English",
}

export const LOCALE_HINTS: Record<Locale, string> = {
  id: "Bahasa Indonesia",
  en: "English",
}

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" &&
  (SUPPORTED_LOCALES as readonly string[]).includes(value)

/** Coerces any unknown value into a supported locale, falling back to default. */
export const normalizeLocale = (value: unknown): Locale =>
  isLocale(value) ? value : DEFAULT_LOCALE