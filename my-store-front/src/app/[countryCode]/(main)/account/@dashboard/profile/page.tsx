import { Metadata } from "next"

import ProfilePhone from "@modules/account/components/profile-phone"
import ProfileBillingAddress from "@modules/account/components/profile-billing-address"
import ProfileEmail from "@modules/account/components/profile-email"
import ProfileName from "@modules/account/components/profile-name"

import { notFound } from "next/navigation"
import { listRegions } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"

export const metadata: Metadata = {
  title: "Profile",
  description: "View and edit your Norda profile.",
}

export default async function Profile() {
  const [customer, regions] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listRegions().catch(() => null),
  ])

  if (!customer || !regions) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6" data-testid="profile-page-wrapper">
      <div className="flex flex-col gap-y-2">
        <span className="brand-eyebrow">Profile</span>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl">
          Your profile
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-[#5B7080]">
          View and update your personal information, including your name, email,
          and phone number. You can also update your billing address.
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
