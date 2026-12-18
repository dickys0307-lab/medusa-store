import { Metadata } from "next"

import { AuthShell } from "@modules/auth/components/auth-ui"
import SignupForm from "@modules/auth/components/signup-form"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaSignupTitle,
    description: t.account.metaSignupDescription,
  }
}

export default async function SignupPage() {
  const { t } = await getServerTranslations()
  return (
    <AuthShell
      eyebrow={t.account.joinUs}
      title={t.auth.signupTitle}
      subtitle={t.auth.signupPageSubtitle}
    >
      <SignupForm />
    </AuthShell>
  )
}
