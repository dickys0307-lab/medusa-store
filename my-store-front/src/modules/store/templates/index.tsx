import { Suspense } from "react"

import { getCatalogData } from "@lib/data/catalog"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogBrowser from "@modules/store/components/catalog"

const StoreTemplate = async ({ countryCode }: { countryCode: string }) => {
  const { products, collections, categories } = await getCatalogData(countryCode)

  return (
    <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
      <CatalogBrowser
        products={products}
        collections={collections}
        categories={categories}
        countryCode={countryCode}
        eyebrow="Katalog"
        heading="Semua produk"
        description="Telusuri seluruh koleksi, lalu saring berdasarkan kategori, harga, varian, dan ketersediaan stok."
      />
    </Suspense>
  )
}

export default StoreTemplate
