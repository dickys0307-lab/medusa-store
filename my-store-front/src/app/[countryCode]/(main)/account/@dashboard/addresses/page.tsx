import { Metadata } from "next"
import { notFound } from "next/navigation"

import AddressBook from "@modules/account/components/address-book"

import { getRegion } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaAddressesTitle,
    description: t.account.metaAddressesDescription,
  }
}

export default async function Addresses(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params
  const { countryCode } = params
  const [customer, region] = await Promise.all([
    retrieveCustomer().catch(() => null),
    getRegion(countryCode).catch(() => null),
  ])

  if (!customer || !region) {
    notFound()
  }

  const { t } = await getServerTranslations()

  return (
    <div className="flex flex-col gap-6" data-testid="addresses-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">{t.account.addresses}</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          {t.account.shippingAddresses}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          {t.account.addressesPageHint}
        </p>
      </div>

      <AddressBook customer={customer} region={region} />
    </div>
  )
}
