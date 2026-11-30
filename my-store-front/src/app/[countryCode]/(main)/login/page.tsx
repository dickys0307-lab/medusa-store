import { Metadata } from "next"

import { AuthShell } from "@modules/auth/components/auth-ui"
import LoginForm from "@modules/auth/components/login-form"

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your account.",
}

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in"
      subtitle="Enter your details to access your orders, saved items, and faster checkout."
    >
      <LoginForm />
    </AuthShell>
  )
}
