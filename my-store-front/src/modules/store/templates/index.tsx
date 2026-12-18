import { Suspense } from "react"

import { getCatalogData } from "@lib/data/catalog"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogBrowser from "@modules/store/components/catalog"
import { getServerTranslations } from "@lib/i18n/server"

const StoreTemplate = async ({ countryCode }: { countryCode: string }) => {
  const { t } = await getServerTranslations()
  const { products, collections, categories } = await getCatalogData(countryCode)

  return (
    <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
      <CatalogBrowser
        products={products}
        collections={collections}
        categories={categories}
        countryCode={countryCode}
        eyebrow={t.store.catalog}
        heading={t.store.allProducts}
        description={t.store.catalogDescription}
      />
    </Suspense>
  )
}

export default StoreTemplate
