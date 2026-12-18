"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "@medusajs/ui"

import { login } from "@lib/data/customer"
import { useTranslations } from "@lib/context/locale-context"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { TextField } from "@modules/auth/components/auth-ui"
import GoogleButton from "@modules/auth/components/google-button"

const LoginForm = () => {
  const t = useTranslations()
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isPending) {
      return
    }

    setIsPending(true)
    setError(null)

    // The login server action reads these fields from FormData.
    const formData = new FormData()
    formData.set("email", email)
    formData.set("password", password)

    try {
      const result = await login(null, formData)

      if (typeof result === "string") {
        setError(result)
        return
      }

      toast.success(t.account.welcomeBack)
      router.push(`/${countryCode}/account`)
      router.refresh()
    } catch (err: any) {
      setError(err?.toString() ?? t.auth.unableSignIn)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form className="flex w-full flex-col gap-y-5" onSubmit={onSubmit} noValidate>
      <TextField
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
        data-testid="email-input"
      />

      <TextField
        label={t.auth.password}
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="••••••••"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
        data-testid="password-input"
      />

      <div className="flex items-center justify-end">
        <LocalizedClientLink
          href="/contact"
          className="text-small-regular transition-colors hover:text-[#0F3B59]"
          style={{ color: "#7D929E" }}
        >
          {t.auth.forgotPassword}
        </LocalizedClientLink>
      </div>

      {error && (
        <p className="text-small-regular text-rose-500" data-testid="login-error-message">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-circle bg-[#0F3B59] px-6 text-base-semi text-white transition-colors duration-200 hover:bg-[#0d3450] disabled:cursor-not-allowed disabled:opacity-60"
        data-testid="sign-in-button"
      >
        {isPending ? t.auth.signingIn : t.auth.signIn}
      </button>

      <div className="flex items-center gap-x-3">
        <span className="h-px flex-1 bg-[#E6E9EB]" />
        <span
          className="text-xsmall-regular uppercase tracking-[0.2em]"
          style={{ color: "#7D929E" }}
        >
          {t.auth.or}
        </span>
        <span className="h-px flex-1 bg-[#E6E9EB]" />
      </div>

      <GoogleButton label={t.auth.signInGoogle} />

      <p className="text-center text-small-regular" style={{ color: "#7D929E" }}>
        {t.auth.noAccount}{" "}
        <LocalizedClientLink
          href="/signup"
          className="font-semibold transition-colors hover:text-[#0F3B59]"
          style={{ color: "#0F3B59" }}
          data-testid="signup-link"
        >
          {t.auth.signUpLink}
        </LocalizedClientLink>
      </p>
    </form>
  )
}

export default LoginForm
