"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import Input from "@modules/common/components/input"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import {
  completeVerifiedSignup,
  resendSignupOtp,
  verifySignupOtp,
} from "@lib/data/customer"
import { useTranslations } from "@lib/context/locale-context"

export default function VerifyOtp() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const countryCode = (params?.countryCode as string) || "id"
  const email = (searchParams.get("email") || "").trim().toLowerCase()

  const [otp, setOtp] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [resending, setResending] = useState(false)
  const [pendingData, setPendingData] = useState<any>(null)

  useEffect(() => {
    if (!email) return
    try {
      const raw = sessionStorage.getItem(`pending_signup:${email}`)
      if (raw) setPendingData(JSON.parse(raw))
    } catch {}
  }, [email])

  const canVerify = useMemo(() => otp.trim().length === 6 && !!email, [otp, email])

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (!email) {
      setError(t.account.emailNotFound)
      return
    }
    startTransition(async () => {
      const res = await verifySignupOtp(email, otp.trim())
      if (!res?.success) {
        setError(res?.message || t.account.otpInvalid)
        return
      }
      const done = await completeVerifiedSignup({
        email,
        password: pendingData?.password,
        first_name: pendingData?.first_name,
        last_name: pendingData?.last_name,
        phone: pendingData?.phone,
      })
      if (!done?.success) {
        setError(done?.message || t.account.signupFailed)
        return
      }
      try {
        sessionStorage.removeItem(`pending_signup:${email}`)
      } catch {}
      router.replace(`/${countryCode}/account?verified=1`)
      router.refresh()
    })
  }

  const handleResend = async () => {
    if (!email) {
      setError(t.account.emailNotFound)
      return
    }
    setResending(true)
    setError(null)
    setInfo(null)
    const res = await resendSignupOtp(email)
    setResending(false)
    if (!res?.success) {
      setError(res?.message || t.account.otpResendFailed)
      return
    }
    setInfo(res?.message || t.account.otpResent)
  }

  return (
    <div className="flex w-full justify-center py-4 small:py-8">
      <div className="brand-card w-full max-w-lg">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="brand-eyebrow">{t.auth.otpTitle}</span>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59]">
            {t.account.enterOtp}
          </h1>
          <p className="text-sm leading-6 text-[#5B7080]">
            {t.account.otpSentTo}{" "}
            <span className="font-medium text-[#0F3B59]">
              {email || t.account.yourEmail}
            </span>
            {t.account.otpValidity}
          </p>
        </div>

        <form onSubmit={handleVerify} className="flex w-full flex-col">
          <div className="flex flex-col w-full gap-y-2">
            <Input
              label={t.auth.otpCode}
              name="otp"
              required
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ""))}
              data-testid="otp-input"
            />
          </div>
          <ErrorMessage error={error} data-testid="otp-error" />
          {info && (
            <p className="mt-2 text-small-regular text-green-700" data-testid="otp-info">
              {info}
            </p>
          )}
          <SubmitButton
            className="mt-6 w-full !rounded-circle !border-[#0F3B59] !bg-[#0F3B59] !text-white !shadow-none hover:!bg-[#0B2E45]"
            data-testid="verify-otp-button"
            disabled={!canVerify || pending}
          >
            {pending ? t.auth.verifying : t.auth.verify}
          </SubmitButton>
        </form>

        <div className="mt-5 flex flex-col items-center gap-3 text-sm text-[#5B7080]">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || !email}
            className="brand-link font-semibold disabled:opacity-50"
            data-testid="resend-otp-button"
          >
            {resending ? t.account.sending : t.account.resendOtp}
          </button>
          <span>
            {t.account.wrongEmail}{" "}
            <button
              type="button"
              onClick={() => router.push(`/${countryCode}/account`)}
              className="brand-link font-semibold"
            >
              {t.account.backToRegister}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}
