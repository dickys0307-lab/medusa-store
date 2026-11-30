"use client"

import { completeGoogleLogin } from "@lib/data/customer"
import { sdk } from "@lib/config"
import { useParams } from "next/navigation"
import { useState } from "react"

const GOOGLE_PROVIDER_ID = "google"

const readReturnTo = (countryCode: string) => {
  if (typeof window === "undefined") {
    return `/${countryCode}/account`
  }

  try {
    const referrer = new URL(document.referrer)
    if (
      referrer.origin === window.location.origin &&
      referrer.pathname.includes("/checkout")
    ) {
      return `${referrer.pathname}${referrer.search}`
    }
  } catch {}

  return `/${countryCode}/account`
}

export function GoogleButton({
  label = "Continue with Google",
}: {
  label?: string
}) {
  const { countryCode } = useParams() as { countryCode?: string }
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleClick = async () => {
    if (isPending) {
      return
    }

    setIsPending(true)
    setError(null)

    const code = countryCode || "id"
    const returnTo = readReturnTo(code)

    try {
      window.sessionStorage.setItem("google_return_to", returnTo)

      const callbackUrl = `${window.location.origin}/${code}/auth/google/callback`
      const result = await sdk.auth.login("customer", GOOGLE_PROVIDER_ID, {
        callback_url: callbackUrl,
      })

      if (
        typeof result === "object" &&
        result !== null &&
        "location" in result &&
        typeof result.location === "string"
      ) {
        window.location.assign(result.location)
        return
      }

      if (typeof result === "string") {
        await completeGoogleLogin(result)
        window.location.assign(returnTo)
        return
      }

      setError("Google SSO is not available right now. Please try again.")
    } catch {
      setError(
        "Google SSO is not configured or unavailable. Please check the store configuration and try again."
      )
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="flex w-full flex-col gap-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-x-3 rounded-circle border border-[#0F3B59] bg-white px-6 text-base-semi text-[#0F3B59] transition-colors duration-200 hover:bg-[#F4F7F9] disabled:cursor-not-allowed disabled:opacity-60"
        data-testid="google-sso-button"
      >
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 48 48"
          focusable="false"
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.7 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.8 6.1C12.3 13.4 17.6 9.5 24 9.5Z"
          />
          <path
            fill="#4285F4"
            d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9.1h12.4c-.5 2.9-2.2 5.3-4.7 7l7.6 5.9c4.4-4.1 6.8-10.1 6.8-17.4Z"
          />
          <path
            fill="#FBBC05"
            d="M10.4 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.3 0 20.1 0 24s.9 7.7 2.6 10.7l7.8-6.1Z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.6-5.9c-2.1 1.4-4.8 2.2-8 2.2-6.4 0-11.7-3.9-13.6-9.4l-7.8 6.1C6.5 42.6 14.6 48 24 48Z"
          />
        </svg>
        <span>{isPending ? "Connecting..." : label}</span>
      </button>
      {error && (
        <p className="text-small-regular text-rose-500" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export default GoogleButton
