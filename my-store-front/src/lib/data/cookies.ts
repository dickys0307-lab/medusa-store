import "server-only"
import { cookies as nextCookies } from "next/headers"

export const getAuthHeaders = async (): Promise<
  { authorization: string } | {}
> => {
  try {
    const cookies = await nextCookies()
    const token = cookies.get("_medusa_jwt")?.value

    if (!token) {
      return {}
    }

    return { authorization: `Bearer ${token}` }
  } catch {
    return {}
  }
}

export const getCacheTag = async (tag: string): Promise<string> => {
  try {
    const cookies = await nextCookies()
    const cacheId = cookies.get("_medusa_cache_id")?.value

    if (!cacheId) {
      return ""
    }

    return `${tag}-${cacheId}`
  } catch (error) {
    return ""
  }
}

export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | {}> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cacheTag = await getCacheTag(tag)

  if (!cacheTag) {
    return {}
  }

  return { tags: [`${cacheTag}`] }
}

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", token, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  })
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", "", {
    maxAge: -1,
  })
}

export type PendingSignup = {
  email: string
  password: string
  first_name?: string
  last_name?: string
  phone?: string
}

export const setPendingSignup = async (pending: PendingSignup) => {
  const cookies = await nextCookies()
  cookies.set("_pending_signup", encodeURIComponent(JSON.stringify(pending)), {
    maxAge: 60 * 15,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  })
}

export const getPendingSignup = async (): Promise<PendingSignup | null> => {
  try {
    const cookies = await nextCookies()
    const raw = cookies.get("_pending_signup")?.value
    if (!raw) {
      return null
    }

    const parsed = JSON.parse(decodeURIComponent(raw))

    if (!parsed?.email || !parsed?.password) {
      return null
    }

    return {
      email: String(parsed.email),
      password: String(parsed.password),
      first_name: parsed.first_name ? String(parsed.first_name) : undefined,
      last_name: parsed.last_name ? String(parsed.last_name) : undefined,
      phone: parsed.phone ? String(parsed.phone) : undefined,
    }
  } catch {
    return null
  }
}

export const removePendingSignup = async () => {
  const cookies = await nextCookies()
  cookies.set("_pending_signup", "", {
    maxAge: -1,
    path: "/",
  })
}

export const getCartId = async () => {
  const cookies = await nextCookies()
  return cookies.get("_medusa_cart_id")?.value
}

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", cartId, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  })
}

export const removeCartId = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", "", {
    maxAge: -1,
  })
}
