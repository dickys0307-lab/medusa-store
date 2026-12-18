import { DEFAULT_LOCALE, type Locale } from "./config"
import en, { type Messages } from "./messages/en"
import id from "./messages/id"

export {
  DEFAULT_LOCALE,
  isLocale,
  normalizeLocale,
  SUPPORTED_LOCALES,
  LOCALE_COOKIE_NAME,
  LOCALE_LABELS,
  LOCALE_HINTS,
  LOCALE_STORAGE_KEY,
} from "./config"
export type { Locale, Messages }

/** Every locale's message bundle, keyed by locale code. */
export const dictionaries: Record<Locale, Messages> = { id, en }

/** Returns the message bundle for a locale, always falling back safely. */
export const getDictionary = (locale: Locale): Messages =>
  dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE]

export type InterpolationParams = Record<
  string,
  string | number | null | undefined
>

/**
 * Replaces `{token}` placeholders inside a translation string.
 *
 *   format("Cart total ({count})", { count: 3 }) // "Cart total (3)"
 *
 * Unknown tokens are left untouched so nothing is silently dropped.
 */
export const format = (
  template: string,
  params?: InterpolationParams
): string => {
  if (!params) {
    return template
  }

  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key]
    return value === null || value === undefined ? match : String(value)
  })
}