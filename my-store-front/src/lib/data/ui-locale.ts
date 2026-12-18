"use server"

import { sdk } from "@lib/config"
import {
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  type Locale,
} from "@lib/i18n/config"
import { revalidateTag } from "next/cache"
import { cookies as nextCookies } from "next/headers"

import { getAuthHeaders, getCacheTag, getCartId } from "./cookies"

/** Key under `customer.metadata` where the UI language is persisted. */
const LOCALE_METADATA_KEY = "locale"

/**
 * Reads the active UI language from the cookie (server-side).
 */
export const getUiLocale = async (): Promise<Locale> => {
  try {
    const cookies = await nextCookies()
    return normalizeLocale(cookies.get(LOCALE_COOKIE_NAME)?.value)
  } catch {
    return normalizeLocale(null)
  }
}

const writeLocaleCookie = async (locale: Locale) => {
  const cookies = await nextCookies()
  cookies.set(LOCALE_COOKIE_NAME, locale, {
    maxAge: 60 * 60 * 24 * 365, // 1 year
    httpOnly: false, // must stay readable by client components
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  })
}

/**
 * Persists the chosen UI language across every surface:
 *  1. the `norda_locale` cookie (server + client reads),
 *  2. the current cart's `locale` (backend content localisation),
 *  3. the signed-in customer's `metadata.locale` (portable across devices).
 *
 * All backend writes are best-effort — the cookie is the source of truth, so a
 * slow/unreachable backend never blocks the language switch.
 */
export const setUiLocale = async (locale: Locale): Promise<Locale> => {
  const next = normalizeLocale(locale)

  await writeLocaleCookie(next)

  // Keep the cart locale in sync so localized product content follows suit.
  try {
    const cartId = await getCartId()
    if (cartId) {
      const headers = { ...(await getAuthHeaders()) }
      await sdk.store.cart.update(cartId, { locale: next }, {}, headers)
      const cartCacheTag = await getCacheTag("carts")
      if (cartCacheTag) {
        revalidateTag(cartCacheTag)
      }
    }
  } catch {
    // Ignore — cart may not exist yet.
  }

  // Persist to customer metadata when signed in (best-effort).
  try {
    const headers = { ...(await getAuthHeaders()) }
    if ("authorization" in headers) {
      let existingMetadata: Record<string, unknown> = {}
      try {
        const { customer } = await sdk.store.customer.retrieve({}, headers)
        existingMetadata =
          (customer?.metadata as Record<string, unknown> | null) ?? {}
      } catch {
        existingMetadata = {}
      }

      await sdk.store.customer.update(
        { metadata: { ...existingMetadata, [LOCALE_METADATA_KEY]: next } },
        {},
        headers
      )

      const customerCacheTag = await getCacheTag("customers")
      if (customerCacheTag) {
        revalidateTag(customerCacheTag)
      }
    }
  } catch {
    // Guests / offline: the cookie still carries the preference.
  }

  return next
}

/**
 * Reads the signed-in customer's stored language preference (or `null`).
 */
export const getCustomerLocale = async (): Promise<Locale | null> => {
  try {
    const headers = { ...(await getAuthHeaders()) }
    if (!("authorization" in headers)) {
      return null
    }

    const { customer } = await sdk.store.customer.retrieve({}, headers)
    const metadata =
      (customer?.metadata as Record<string, unknown> | null) ?? {}
    const value = metadata[LOCALE_METADATA_KEY]

    return typeof value === "string" ? normalizeLocale(value) : null
  } catch {
    return null
  }
}
