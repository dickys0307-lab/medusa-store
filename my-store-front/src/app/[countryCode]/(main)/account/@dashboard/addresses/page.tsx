import { Metadata } from "next"
import { notFound } from "next/navigation"

import AddressBook from "@modules/account/components/address-book"

import { getRegion } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"

export const metadata: Metadata = {
  title: "Addresses",
  description: "View your addresses",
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

  return (
    <div className="flex flex-col gap-6" data-testid="addresses-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">Addresses</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          Shipping addresses
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          View and update your shipping addresses. Add as many as you like —
          saved addresses make checkout faster.
        </p>
      </div>

      <AddressBook customer={customer} region={region} />
    </div>
  )
}
