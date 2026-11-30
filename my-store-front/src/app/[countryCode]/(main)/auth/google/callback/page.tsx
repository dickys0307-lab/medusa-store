"use client"

import {
  completeGoogleLogin,
  linkGoogleCustomer,
} from "@lib/data/customer"
import { sdk } from "@lib/config"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { AuthShell } from "@modules/auth/components/auth-ui"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const GOOGLE_PROVIDER_ID = "google"

const decodeJwtPayload = (token: string): Record<string, unknown> => {
  const segment = token.split(".")[1]

  if (!segment) {
    throw new Error("Invalid Google authentication token.")
  }

  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/")
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")
  const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))

  return JSON.parse(new TextDecoder().decode(bytes))
}

const sanitizeReturnTo = (value: string | null, countryCode: string) => {
  if (!value || !value.startsWith(`/${countryCode}/`) || value.startsWith("//")) {
    return `/${countryCode}/account`
  }

  return value
}

const isExistingCustomerError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  return /already|exists|duplicate|terdaftar/i.test(message)
}

export default function GoogleCallbackPage() {
  const { countryCode } = useParams() as { countryCode?: string }
  const router = useRouter()
  const hasStarted = useRef(false)
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  )
  const [message, setMessage] = useState(
    "Completing Google sign-in, please wait..."
  )

  useEffect(() => {
    if (hasStarted.current) {
      return
    }

    hasStarted.current = true

    const run = async () => {
      const code = countryCode || "id"
      const returnTo = sanitizeReturnTo(
        window.sessionStorage.getItem("google_return_to"),
        code
      )

      try {
        const queryParams = Object.fromEntries(
          new URLSearchParams(window.location.search).entries()
        )

        const errorCode = queryParams.error
        if (errorCode) {
          throw new Error(
            errorCode === "access_denied"
              ? "Google sign-in was cancelled. Please try again."
              : "Google sign-in failed. Please try again."
          )
        }

        if (!queryParams.code) {
          throw new Error(
            "Google did not return an authorization code. Please try again."
          )
        }

        const callbackToken = await sdk.auth.callback(
          "customer",
          GOOGLE_PROVIDER_ID,
          queryParams
        )

        if (typeof callbackToken !== "string") {
          throw new Error(
            "Google SSO is not configured. Please check the store configuration."
          )
        }

        const payload = decodeJwtPayload(callbackToken)
        const actorId =
          typeof payload.actor_id === "string" ? payload.actor_id : ""
        let finalToken = callbackToken

        if (!actorId) {
          const metadata = (payload.user_metadata || {}) as Record<
            string,
            unknown
          >
          const emailValue = metadata.email
          const email =
            typeof emailValue === "string" ? emailValue.trim().toLowerCase() : ""

          if (!email) {
            throw new Error(
              "Google did not share an email address. Please try again."
            )
          }

          const fullName =
            typeof metadata.name === "string"
              ? metadata.name.trim().split(/\s+/)
              : []
          const firstName =
            (typeof metadata.given_name === "string" && metadata.given_name) ||
            fullName[0] ||
            "Google"
          const lastName =
            (typeof metadata.family_name === "string" &&
              metadata.family_name) ||
            fullName.slice(1).join(" ") ||
            "Customer"
          const googleSub =
            typeof metadata.sub === "string" ? metadata.sub : undefined

          try {
            await sdk.store.customer.create({
              email,
              first_name: firstName,
              last_name: lastName,
              metadata: googleSub ? { google_sub: googleSub } : undefined,
            })
          } catch (createError) {
            if (!isExistingCustomerError(createError)) {
              throw createError
            }

            await linkGoogleCustomer(callbackToken)
          }

          const refreshed = await sdk.auth.refresh()

          if (!("token" in refreshed) || typeof refreshed.token !== "string") {
            throw new Error(
              "Could not finish Google sign-in. Please try again."
            )
          }

          finalToken = refreshed.token
        }

        await completeGoogleLogin(finalToken)

        window.sessionStorage.removeItem("google_return_to")
        setStatus("success")
        setMessage("Signed in successfully. Redirecting...")
        router.replace(returnTo)
        router.refresh()
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : String(error)
        const friendlyMessage = /not configured|unavailable/i.test(rawMessage)
          ? "Google SSO is not configured or unavailable. Please try again later."
          : /fetch failed|network|timeout|timeout/i.test(rawMessage)
            ? "Could not reach the server during Google sign-in. Please try again."
            : rawMessage

        setStatus("error")
        setMessage(friendlyMessage)
      }
    }

    run()
  }, [countryCode, router])

  return (
    <AuthShell
      eyebrow="Secure sign-in"
      title="Google sign-in"
      subtitle="Finishing your Google authentication"
    >
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-y-6 text-center">
        {status === "loading" && (
          <>
            <span
              className="h-10 w-10 animate-spin rounded-circle border-2 border-t-transparent"
              style={{ borderColor: "#0F3B59", borderTopColor: "transparent" }}
              aria-hidden
            />
            <p className="text-base-regular text-[#44515B]" aria-live="polite">
              {message}
            </p>
          </>
        )}

        {status === "success" && (
          <p className="text-base-regular text-[#0F3B59]" aria-live="polite">
            {message}
          </p>
        )}

        {status === "error" && (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-circle bg-rose-50 text-2xl text-rose-500">
              !
            </div>
            <p className="text-base-regular text-rose-600" role="alert">
              {message}
            </p>
            <LocalizedClientLink
              href="/login"
              className="text-small-semi text-[#0F3B59] underline underline-offset-4"
            >
              Back to login
            </LocalizedClientLink>
          </>
        )}
      </div>
    </AuthShell>
  )
}
