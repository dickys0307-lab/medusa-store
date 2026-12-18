import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { getMyMembership } from "@lib/data/membership"
import VoucherWallet from "@modules/membership/components/voucher-wallet"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaVouchersTitle,
    description: t.account.metaVouchersDescription,
  }
}

export default async function VouchersPage() {
  const customer = await retrieveCustomer().catch(() => null)

  if (!customer) {
    notFound()
  }

  const snapshot = await getMyMembership().catch(() => null)

  const vouchers = snapshot?.vouchers ?? []
  const counts = snapshot?.counts ?? {
    available: vouchers.filter((v) => v.status === "available" && !v.is_expired)
      .length,
    used: vouchers.filter((v) => v.status === "used").length,
    expired: vouchers.filter((v) => v.status === "expired" || v.is_expired)
      .length,
    total: vouchers.length,
  }

  return <VoucherWallet vouchers={vouchers} counts={counts} />
}
