import React, { Suspense } from "react"

import ImageGallery from "@modules/products/components/image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductOnboardingCta from "@modules/products/components/product-onboarding-cta"
import ProductReviews from "@modules/products/components/product-reviews"
import ProductTabs from "@modules/products/components/product-tabs"
import RelatedProducts from "@modules/products/components/related-products"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

import ProductActionsWrapper from "./product-actions-wrapper"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  images: HttpTypes.StoreProductImage[]
}

const ProductTemplate: React.FC<ProductTemplateProps> = ({
  product,
  region,
  countryCode,
  images,
}) => {
  if (!product || !product.id) {
    return notFound()
  }

  return (
    <>
      {/*
        Split-screen detail view: a medium-sized gallery on the left and a
        sticky purchase panel on the right. Track widths are capped and the
        whole grid is centred so the product photo stays proportionate instead
        of stretching across the full 1440px container.
      */}
      <div
        className="content-container pb-10 pt-2 small:pb-14 small:pt-4"
        data-testid="product-container"
      >
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 gap-x-10 gap-y-8 small:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] small:items-start">
          <div className="min-w-0">
            <ImageGallery images={images} />
          </div>

          <div className="flex w-full flex-col gap-y-5 small:sticky small:top-24">
            <ProductInfo product={product} />

            <Suspense
              fallback={
                <ProductActions
                  disabled={true}
                  product={product}
                  region={region}
                />
              }
            >
              <ProductActionsWrapper id={product.id} region={region} />
            </Suspense>

            <ProductTabs product={product} />
            <ProductOnboardingCta />
          </div>
        </div>
      </div>

      <div
        className="content-container border-t border-[#E2E8F0] pb-12 pt-10 small:pb-16 small:pt-14"
        data-testid="product-reviews-container"
      >
        <div className="mx-auto max-w-[1120px]">
          <ProductReviews productId={product.id} />
        </div>
      </div>

      <div
        className="content-container pb-14 pt-6 small:pb-20 small:pt-9"
        data-testid="related-products-container"
      >
        <Suspense fallback={<SkeletonRelatedProducts />}>
          <RelatedProducts product={product} countryCode={countryCode} />
        </Suspense>
      </div>
    </>
  )
}

export default ProductTemplate
