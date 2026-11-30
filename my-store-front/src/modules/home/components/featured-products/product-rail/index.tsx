import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"

import InteractiveLink from "@modules/common/components/interactive-link"
import ProductPreview from "@modules/products/components/product-preview"
import { BRAND_GOLD } from "@lib/brand"

export default async function ProductRail({
  collection,
  region,
}: {
  collection: HttpTypes.StoreCollection
  region: HttpTypes.StoreRegion
}) {
  const {
    response: { products: pricedProducts },
  } = await listProducts({
    regionId: region.id,
    queryParams: {
      collection_id: collection.id,
      fields:
        "*variants.calculated_price,+variants.inventory_quantity,*variants.images",
    },
  })

  if (!pricedProducts) {
    return null
  }

  return (
    <div className="content-container py-12 small:py-16">
      <div className="flex items-end justify-between mb-8">
        <div className="flex flex-col gap-y-3">
          <span
            className="h-px w-12"
            style={{ backgroundColor: BRAND_GOLD }}
            aria-hidden
          />
          <h2 className="text-2xl-semi text-black">{collection.title}</h2>
        </div>
        <InteractiveLink href={`/collections/${collection.handle}`}>
          View all
        </InteractiveLink>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 xsmall:grid-cols-3 small:grid-cols-4 medium:grid-cols-6">
        {pricedProducts &&
          pricedProducts.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} isFeatured />
            </li>
          ))}
      </ul>
    </div>
  )
}
