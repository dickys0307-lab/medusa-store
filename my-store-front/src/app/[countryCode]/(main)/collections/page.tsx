import { Metadata } from "next"
import { Suspense } from "react"

import { getCatalogData } from "@lib/data/catalog"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogBrowser from "@modules/store/components/catalog"

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Jelajahi semua produk, saring berdasarkan kategori, harga, varian, dan ketersediaan stok.",
}

type Props = {
  params: Promise<{ countryCode: string }>
}

export default async function CollectionsPage(props: Props) {
  const { countryCode } = await props.params

  const { products, collections, categories } = await getCatalogData(countryCode)

  return (
    <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
      <CatalogBrowser
        products={products}
        collections={collections}
        categories={categories}
        countryCode={countryCode}
        showCollections
        eyebrow="Curated edits"
        heading="Collections"
        description="Jelajahi setiap produk yang dipublikasikan. Cari, saring berdasarkan kategori, varian, dan harga secara real-time."
      />
    </Suspense>
  )
}
