"use client"

import { useEffect } from "react"
import { useActionState } from "react"
import { useParams, useRouter } from "next/navigation"
import Input from "@modules/common/components/input"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import GoogleButton from "@modules/auth/components/google-button"
import { requestSignupOtp } from "@lib/data/customer"
import { format, useTranslations } from "@lib/context/locale-context"
import { STOREFRONT_NAME } from "@lib/brand"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Register = ({ setCurrentView }: Props) => {
  const t = useTranslations()
  const [message, formAction] = useActionState(requestSignupOtp, null)
  const router = useRouter()
  const params = useParams()
  const countryCode = (params?.countryCode as string) || "id"

  useEffect(() => {
    if (message && typeof message === "object" && (message as any).success) {
      const targetEmail = (message as any).email
      if (targetEmail) {
        router.push(
          `/${countryCode}/verify-otp?email=${encodeURIComponent(targetEmail)}`
        )
      }
    }
  }, [message, router, countryCode])

  const errorText =
    message && typeof message === "object" && !(message as any).success
      ? (message as any).message || t.account.otpSendFailed
      : typeof message === "string"
      ? message
      : null

  return (
    <div className="flex w-full flex-col items-center" data-testid="register-page">
      <form className="flex w-full flex-col" action={formAction}>
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label={t.account.firstName}
            name="first_name"
            required
            autoComplete="given-name"
            data-testid="first-name-input"
          />
          <Input
            label={t.account.lastName}
            name="last_name"
            required
            autoComplete="family-name"
            data-testid="last-name-input"
          />
          <Input
            label={t.account.email}
            name="email"
            required
            type="email"
            autoComplete="email"
            data-testid="email-input"
          />
          <Input
            label={t.account.phone}
            name="phone"
            type="tel"
            autoComplete="tel"
            data-testid="phone-input"
          />
          <Input
            label={t.account.password}
            name="password"
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        <ErrorMessage error={errorText} data-testid="register-error" />
        <span className="mt-6 text-center text-xs leading-5 text-[#5B7080]">
          {format(t.account.termsIntro, { brand: STOREFRONT_NAME })}
          <LocalizedClientLink href="/content/privacy-policy" prefetch className="brand-link">
            {t.account.privacyPolicy}
          </LocalizedClientLink>{" "}
          {t.account.termsAnd}{" "}
          <LocalizedClientLink href="/content/terms-of-use" prefetch className="brand-link">
            {t.account.termsOfUse}
          </LocalizedClientLink>
          {format(t.account.termsOutro, { brand: STOREFRONT_NAME })}.
        </span>
        <SubmitButton
          className="mt-6 w-full !rounded-circle !border-[#0F3B59] !bg-[#0F3B59] !text-white !shadow-none hover:!bg-[#0B2E45]"
          data-testid="register-button"
        >
          {t.account.registerCta}
        </SubmitButton>
      </form>

      <div className="mt-6 flex w-full items-center gap-x-3">
        <span className="h-px flex-1 bg-[#E6E9EB]" />
        <span className="text-xsmall-regular uppercase tracking-[0.2em] text-[#7D929E]">
          {t.auth.or}
        </span>
        <span className="h-px flex-1 bg-[#E6E9EB]" />
      </div>

      <div className="mt-4 w-full">
        <GoogleButton label={t.auth.continueGoogle} />
      </div>

      <span className="mt-6 text-center text-sm text-[#5B7080]">
        {t.auth.haveAccount}{" "}
        <button
          onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
          className="brand-link font-semibold"
        >
          {t.auth.signIn}
        </button>
      </span>
    </div>
  )
}

export default Register
