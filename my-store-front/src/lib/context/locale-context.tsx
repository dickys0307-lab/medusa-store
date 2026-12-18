"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react"
import { useRouter } from "next/navigation"

import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type Locale,
} from "@lib/i18n/config"
import { format, getDictionary, type Messages } from "@lib/i18n"
import { setUiLocale } from "@lib/data/ui-locale"

type LocaleContextValue = {
  /** Active storefront language. */
  locale: Locale
  /** Message bundle for the active language. */
  t: Messages
  /** Switch the language everywhere (cookie + cart + customer metadata). */
  setLocale: (locale: Locale) => void
  /** True while a language switch is being persisted. */
  isPending: boolean
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  t: getDictionary(DEFAULT_LOCALE),
  setLocale: () => {},
  isPending: false,
})

/** Full locale context: language, messages and the setter. */
export const useLocale = () => useContext(LocaleContext)

/** Shorthand for components that only need the message bundle. */
export const useTranslations = () => useContext(LocaleContext).t

/** Re-exported so client components can interpolate without extra imports. */
export { format }

const readStoredLocale = (): Locale | null => {
  if (typeof window === "undefined") {
    return null
  }
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return raw ? normalizeLocale(raw) : null
  } catch {
    return null
  }
}

const writeStoredLocale = (locale: Locale) => {
  if (typeof window === "undefined") {
    return
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Storage may be disabled; the cookie remains the source of truth.
  }
}

/**
 * Holds the active storefront language for the whole (main) layout.
 *
 * `initialLocale` comes from the cookie on the server, so the very first paint
 * is already in the correct language (no flicker). The browser copy in
 * `localStorage` is kept in sync as a fast client-side mirror, and switching a
 * language persists it through `setUiLocale` (cookie + cart + customer
 * metadata) before refreshing the server components.
 */
export default function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale
  children: React.ReactNode
}) {
  const router = useRouter()
  const [locale, setLocaleState] = useState<Locale>(
    normalizeLocale(initialLocale)
  )
  const [isPending, startTransition] = useTransition()

  // Keep the browser mirror aligned with the authoritative server value and
  // pick up changes coming from the settings page / other tabs.
  useEffect(() => {
    const normalized = normalizeLocale(initialLocale)
    setLocaleState(normalized)
    writeStoredLocale(normalized)
  }, [initialLocale])

  useEffect(() => {
    const stored = readStoredLocale()
    if (stored && stored !== normalizeLocale(initialLocale)) {
      writeStoredLocale(normalizeLocale(initialLocale))
    }
  }, [initialLocale])

  const setLocale = useCallback(
    (next: Locale) => {
      const normalized = normalizeLocale(next)
      if (normalized === locale) {
        return
      }

      // Optimistic: update UI + mirror instantly, persist in the background.
      writeStoredLocale(normalized)
      setLocaleState(normalized)

      startTransition(async () => {
        await setUiLocale(normalized).catch(() => null)
        router.refresh()
      })
    },
    [locale, router]
  )

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      t: getDictionary(locale),
      setLocale,
      isPending,
    }),
    [locale, setLocale, isPending]
  )

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  )
}
