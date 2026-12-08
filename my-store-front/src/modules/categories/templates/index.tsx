import { notFound } from "next/navigation"
import { Suspense } from "react"

import { HttpTypes } from "@medusajs/types"

import { getCatalogData } from "@lib/data/catalog"
import InteractiveLink from "@modules/common/components/interactive-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import CatalogBrowser from "@modules/store/components/catalog"

export default async function CategoryTemplate({
  category,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  countryCode: string
}) {
  if (!category || !countryCode) notFound()

  const parents: HttpTypes.StoreProductCategory[] = []

  const getParents = (current: HttpTypes.StoreProductCategory) => {
    if (current.parent_category) {
      parents.push(current.parent_category)
      getParents(current.parent_category)
    }
  }

  getParents(category)

  const { products, collections, categories } = await getCatalogData(countryCode, {
    categoryId: category.id,
  })

  return (
    <div>
      <header className="content-container flex flex-col gap-3 pt-4">
        <nav
          className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-black/40"
          aria-label="Breadcrumb"
        >
          <LocalizedClientLink href="/" className="hover:text-[#0F3B59]">
            Home
          </LocalizedClientLink>
          <span>/</span>
          {parents
            .slice()
            .reverse()
            .map((parent) => (
              <span key={parent.id} className="flex items-center gap-2">
                <LocalizedClientLink
                  href={`/categories/${parent.handle}`}
                  className="hover:text-[#0F3B59]"
                >
                  {parent.name}
                </LocalizedClientLink>
                <span>/</span>
              </span>
            ))}
          <span className="text-[#0F3B59]">{category.name}</span>
        </nav>

        {category.category_children && category.category_children.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {category.category_children.map((child) => (
              <li key={child.id}>
                <InteractiveLink href={`/categories/${child.handle}`}>
                  {child.name}
                </InteractiveLink>
              </li>
            ))}
          </ul>
        )}
      </header>

      <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
        <CatalogBrowser
          products={products}
          collections={collections}
          categories={categories}
          countryCode={countryCode}
          scope={{ categoryId: category.id }}
          eyebrow="Kategori"
          heading={category.name}
          description={category.description ?? undefined}
        />
      </Suspense>
    </div>
  )
}
