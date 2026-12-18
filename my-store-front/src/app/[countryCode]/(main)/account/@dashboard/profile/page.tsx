import { Metadata } from "next"

import ProfilePhone from "@modules/account/components/profile-phone"
import ProfileBillingAddress from "@modules/account/components/profile-billing-address"
import ProfileEmail from "@modules/account/components/profile-email"
import ProfileName from "@modules/account/components/profile-name"

import { notFound } from "next/navigation"
import { listRegions } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaProfileTitle,
    description: t.account.metaProfileDescription,
  }
}

export default async function Profile() {
  const [customer, regions] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listRegions().catch(() => null),
  ])

  if (!customer || !regions) {
    notFound()
  }

  const { t } = await getServerTranslations()

  return (
    <div className="flex flex-col gap-6" data-testid="profile-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">{t.account.profile}</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          {t.account.yourProfile}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          {t.account.profilePageHint}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <section className="brand-card">
          <ProfileName customer={customer} />
        </section>
        <section className="brand-card">
          <ProfileEmail customer={customer} />
        </section>
        <section className="brand-card">
          <ProfilePhone customer={customer} />
        </section>
        <section className="brand-card">
          <ProfileBillingAddress customer={customer} regions={regions} />
        </section>
      </div>
    </div>
  )
}
