import { Metadata } from "next"

import ProfileRefundAccount from "@modules/account/components/profile-refund-account"

import { notFound } from "next/navigation"
import { retrieveCustomer } from "@lib/data/customer"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaRekeningTitle,
    description: t.account.metaRekeningDescription,
  }
}

export default async function Rekening() {
  const customer = await retrieveCustomer().catch(() => null)

  if (!customer) {
    notFound()
  }

  const { t } = await getServerTranslations()

  return (
    <div className="flex flex-col gap-6" data-testid="rekening-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">{t.account.rekening}</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          {t.account.rekeningData}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          {t.account.rekeningPageHint}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <section className="brand-card">
          <ProfileRefundAccount customer={customer} />
        </section>
      </div>
    </div>
  )
}
