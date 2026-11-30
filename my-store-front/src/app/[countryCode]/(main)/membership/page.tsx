import { Metadata } from "next"

import { retrieveCustomer } from "@lib/data/customer"
import { getMembershipPlans, getMyMembership } from "@lib/data/membership"
import MembershipTemplate from "@modules/membership/templates/membership-template"

export const metadata: Metadata = {
  title: "Norda VIP Membership",
  description:
    "Gabung Norda VIP dan dapatkan voucher diskon serta gratis ongkir otomatis di akunmu.",
}

type Params = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ status?: string; ref?: string }>
}

export default async function MembershipPage(props: Params) {
  const [{ countryCode }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])

  const customer = await retrieveCustomer().catch(() => null)

  const [plans, snapshot] = await Promise.all([
    getMembershipPlans().catch(() => []),
    customer
      ? getMyMembership().catch(() => null)
      : Promise.resolve(null),
  ])

  return (
    <MembershipTemplate
      countryCode={countryCode}
      isAuthenticated={Boolean(customer)}
      plans={plans}
      snapshot={snapshot}
      returnStatus={searchParams?.status ?? null}
      returnReference={searchParams?.ref ?? null}
    />
  )
}
