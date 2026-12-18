import { Metadata } from "next"

import { AuthShell } from "@modules/auth/components/auth-ui"
import LoginForm from "@modules/auth/components/login-form"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaLoginTitle,
    description: t.account.metaLoginDescription,
  }
}

export default async function LoginPage() {
  const { t } = await getServerTranslations()
  return (
    <AuthShell
      eyebrow={t.account.welcomeBack}
      title={t.auth.signIn}
      subtitle={t.auth.loginPageSubtitle}
    >
      <LoginForm />
    </AuthShell>
  )
}
