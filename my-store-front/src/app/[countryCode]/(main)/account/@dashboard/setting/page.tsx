import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import Setting from "@modules/account/components/setting"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaSettingTitle,
    description: t.account.metaSettingDescription,
  }
}

export default async function SettingPage() {
  const customer = await retrieveCustomer().catch(() => null)

  if (!customer) {
    notFound()
  }

  return <Setting />
}
