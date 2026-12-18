import { Metadata } from "next"

import LoginTemplate from "@modules/account/templates/login-template"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaLoginTitle,
    description: t.account.metaLoginDescription,
  }
}

export default function Login() {
  return <LoginTemplate />
}
