import { Metadata } from "next"

import { AuthShell } from "@modules/auth/components/auth-ui"
import SignupForm from "@modules/auth/components/signup-form"

export const metadata: Metadata = {
  title: "Sign Up",
  description: "Create your account.",
}

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="Join us"
      title="Create account"
      subtitle="Set up your profile in a few seconds and keep everything in one place."
    >
      <SignupForm />
    </AuthShell>
  )
}
