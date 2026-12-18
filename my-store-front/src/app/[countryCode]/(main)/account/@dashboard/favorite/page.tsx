import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { getFavoriteIds, getFavoriteProducts } from "@lib/data/favorites"
import FavoriteList from "@modules/account/components/favorite"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaFavoriteTitle,
    description: t.account.metaFavoriteDescription,
  }
}

type Props = {
  params: Promise<{ countryCode: string }>
}

export default async function FavoritePage(props: Props) {
  const params = await props.params
  const customer = await retrieveCustomer().catch(() => null)

  if (!customer) {
    notFound()
  }

  const { ids } = await getFavoriteIds().catch(() => ({
    authenticated: false,
    ids: [] as string[],
  }))

  const products = await getFavoriteProducts({
    ids,
    countryCode: params.countryCode,
  }).catch(() => [])

  return <FavoriteList products={products} countryCode={params.countryCode} />
}
