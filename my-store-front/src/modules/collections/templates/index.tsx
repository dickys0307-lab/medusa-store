import { Suspense } from "react"

import { HttpTypes } from "@medusajs/types"

import { getCatalogData } from "@lib/data/catalog"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogBrowser from "@modules/store/components/catalog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default async function CollectionTemplate({
  collection,
  countryCode,
}: {
  collection: HttpTypes.StoreCollection
  countryCode: string
}) {
  const { products, collections, categories } = await getCatalogData(countryCode, {
    collectionId: collection.id,
  })

  return (
    <div>
      <header className="content-container pt-4">
        <nav
          className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-black/40"
          aria-label="Breadcrumb"
        >
          <LocalizedClientLink href="/" className="hover:text-[#0F3B59]">
            Home
          </LocalizedClientLink>
          <span>/</span>
          <LocalizedClientLink href="/collections" className="hover:text-[#0F3B59]">
            Collections
          </LocalizedClientLink>
          <span>/</span>
          <span className="text-[#0F3B59]">{collection.title}</span>
        </nav>
      </header>

      <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
        <CatalogBrowser
          products={products}
          collections={collections}
          categories={categories}
          countryCode={countryCode}
          scope={{ collectionId: collection.id }}
          eyebrow="Koleksi"
          heading={collection.title}
          description={`Semua produk dalam koleksi ${collection.title}.`}
        />
      </Suspense>
    </div>
  )
}
