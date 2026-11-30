import { login } from "@lib/data/customer"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import GoogleButton from "@modules/auth/components/google-button"
import { useActionState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Login = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(login, null)

  return (
    <div className="flex w-full flex-col items-center" data-testid="login-page">
      <form className="w-full" action={formAction}>
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label="Email"
            name="email"
            type="email"
            title="Enter a valid email address."
            autoComplete="email"
            required
            data-testid="email-input"
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            data-testid="password-input"
          />
        </div>
        <ErrorMessage error={message} data-testid="login-error-message" />
        <SubmitButton
          data-testid="sign-in-button"
          className="mt-6 w-full !rounded-circle !border-[#0F3B59] !bg-[#0F3B59] !text-white !shadow-none hover:!bg-[#0B2E45]"
        >
          Sign in
        </SubmitButton>
      </form>

      <div className="mt-6 flex w-full items-center gap-x-3">
        <span className="h-px flex-1 bg-[#E6E9EB]" />
        <span className="text-xsmall-regular uppercase tracking-[0.2em] text-[#7D929E]">
          or
        </span>
        <span className="h-px flex-1 bg-[#E6E9EB]" />
      </div>

      <div className="mt-4 w-full">
        <GoogleButton label="Continue with Google" />
      </div>

      <span className="mt-6 text-center text-sm text-[#5B7080]">
        Not a member?{" "}
        <button
          onClick={() => setCurrentView(LOGIN_VIEW.REGISTER)}
          className="brand-link font-semibold"
          data-testid="register-button"
        >
          Join us
        </button>
      </span>
    </div>
  )
}

export default Login
