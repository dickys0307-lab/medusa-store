import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"

/**
 * Shared loading skeleton for the main storefront pages (home, collections,
 * about, blog, contact, ...). Rendered instantly on navigation so the router
 * never appears to freeze while server components fetch data.
 */
export default function Loading() {
  return (
    <div className="content-container pb-12 pt-4 small:pb-16 small:pt-8" data-testid="page-loader">
      <div className="mb-9 flex flex-col gap-y-3">
        <span className="h-px w-12 animate-pulse bg-gray-200" />
        <div className="h-8 w-64 animate-pulse rounded bg-gray-100" />
      </div>
      <SkeletonProductGrid numberOfProducts={12} />
    </div>
  )
}
