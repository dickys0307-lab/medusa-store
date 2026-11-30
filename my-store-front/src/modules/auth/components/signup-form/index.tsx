"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "@medusajs/ui"

import { signup } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { TextField } from "@modules/auth/components/auth-ui"
import GoogleButton from "@modules/auth/components/google-button"

const SignupForm = () => {
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }

  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isPending) {
      return
    }

    setError(null)

    if (!fullName.trim()) {
      setError("Please enter your full name.")
      return
    }

    if (!email.trim()) {
      setError("Please enter your email address.")
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.")
      return
    }

    setIsPending(true)

    // Medusa expects first_name / last_name — split the single "Full Name" field.
    const [firstName, ...rest] = fullName.trim().split(/\s+/)
    const lastName = rest.join(" ")

    const formData = new FormData()
    formData.set("first_name", firstName ?? "")
    formData.set("last_name", lastName)
    formData.set("email", email.trim().toLowerCase())
    formData.set("password", password)

    try {
      const result = await signup(null, formData)

      if (!result?.success) {
        setError(result?.message || "Unable to send the verification code.")
        return
      }

      toast.success(result.message || "Verification code sent")
      router.push(
        `/${countryCode}/verify-otp?email=${encodeURIComponent(result.email)}`
      )
    } catch (err: any) {
      setError(err?.toString() ?? "Unable to create your account right now.")
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form className="flex w-full flex-col gap-y-5" onSubmit={onSubmit} noValidate>
      <TextField
        label="Full Name"
        name="full_name"
        type="text"
        autoComplete="name"
        placeholder="Jane Doe"
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        required
        data-testid="full-name-input"
      />

      <TextField
        label="Email"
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
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
        data-testid="password-input"
      />

      <TextField
        label="Confirm Password"
        name="confirm_password"
        type="password"
        autoComplete="new-password"
        placeholder="Repeat your password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        required
        data-testid="confirm-password-input"
      />

      {error && (
        <p className="text-small-regular text-rose-500" data-testid="signup-error-message">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-circle bg-[#0F3B59] px-6 text-base-semi text-white transition-colors duration-200 hover:bg-[#0d3450] disabled:cursor-not-allowed disabled:opacity-60"
        data-testid="create-account-button"
      >
        {isPending ? "Sending code..." : "Create Account"}
      </button>

      <div className="flex items-center gap-x-3">
        <span className="h-px flex-1 bg-[#E6E9EB]" />
        <span
          className="text-xsmall-regular uppercase tracking-[0.2em]"
          style={{ color: "#7D929E" }}
        >
          or
        </span>
        <span className="h-px flex-1 bg-[#E6E9EB]" />
      </div>

      <GoogleButton label="Sign up with Google" />

      <p className="text-center text-small-regular" style={{ color: "#7D929E" }}>
        Already have an account?{" "}
        <LocalizedClientLink
          href="/login"
          className="font-semibold transition-colors hover:text-[#0F3B59]"
          style={{ color: "#0F3B59" }}
          data-testid="login-link"
        >
          Log in
        </LocalizedClientLink>
      </p>
    </form>
  )
}

export default SignupForm
