import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { HttpTypes } from "@medusajs/types"
import { BRAND_NAVY, BRAND_SLATE } from "@lib/brand"
import Product from "../product-preview"

type RelatedProductsProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
}

export default async function RelatedProducts({
  product,
  countryCode,
}: RelatedProductsProps) {
  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  // edit this function to define your related products logic
  const queryParams: HttpTypes.StoreProductListParams = {}
  if (region?.id) {
    queryParams.region_id = region.id
  }
  if (product.collection_id) {
    queryParams.collection_id = [product.collection_id]
  }
  if (product.tags) {
    queryParams.tag_id = product.tags
      .map((t) => t.id)
      .filter(Boolean) as string[]
  }
  queryParams.is_giftcard = false

  const products = await listProducts({
    queryParams,
    countryCode,
  }).then(({ response }) => {
    return response.products.filter(
      (responseProduct) => responseProduct.id !== product.id
    )
  })

  if (!products.length) {
    return null
  }

  return (
    <div>
      <div className="mb-6 flex flex-col items-center text-center small:mb-8">
        <span
          className="text-[10px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: BRAND_SLATE }}
        >
          Related products
        </span>
        <p
          className="mt-2 max-w-lg text-lg font-semibold tracking-tight"
          style={{ color: BRAND_NAVY }}
        >
          You might also want to check out these products.
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 xsmall:grid-cols-3 small:grid-cols-4">
        {products.map((product) => (
          <li key={product.id}>
            <Product region={region} product={product} />
          </li>
        ))}
      </ul>
    </div>
  )
}
