import { cookies } from "next/headers"

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  type Locale,
} from "./config"
import { getDictionary, type Messages } from "./index"

/**
 * Reads the active UI language from the cookie for server components.
 * Falls back to the default locale when the cookie is absent or unreadable.
 */
export const getServerLocale = async (): Promise<Locale> => {
  try {
    const store = await cookies()
    return normalizeLocale(store.get(LOCALE_COOKIE_NAME)?.value)
  } catch {
    return DEFAULT_LOCALE
  }
}

/**
 * Convenience wrapper returning both the locale and its message bundle for
 * server components:
 *
 *   const { t } = await getServerTranslations()
 *   return <h1>{t.account.title}</h1>
 */
export const getServerTranslations = async (): Promise<{
  locale: Locale
  t: Messages
}> => {
  const locale = await getServerLocale()
  return { locale, t: getDictionary(locale) }
}
