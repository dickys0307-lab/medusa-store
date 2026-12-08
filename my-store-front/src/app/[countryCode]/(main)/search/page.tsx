import { Metadata } from "next"
import { Suspense } from "react"

import { getCatalogData } from "@lib/data/catalog"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogBrowser from "@modules/store/components/catalog"

export const metadata: Metadata = {
  title: "Pencarian",
  description:
    "Cari produk dengan kata kunci lalu saring berdasarkan kategori, harga, varian, dan ketersediaan stok.",
}

type Props = {
  params: Promise<{ countryCode: string }>
}

export default async function SearchPage(props: Props) {
  const { countryCode } = await props.params

  const { products, collections, categories } = await getCatalogData(countryCode)

  return (
    <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
      <CatalogBrowser
        products={products}
        collections={collections}
        categories={categories}
        countryCode={countryCode}
        eyebrow="Pencarian"
        heading="Cari produk"
        description="Temukan produk dengan kata kunci, lalu persempit hasilnya dengan kategori, harga, varian, dan ketersediaan stok."
        searchPlaceholder="Cari produk, kategori, atau koleksi"
      />
    </Suspense>
  )
}
