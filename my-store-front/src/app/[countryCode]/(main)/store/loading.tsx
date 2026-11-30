import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"

/**
 * Store page skeleton: mirrors the refinement-list + dense product grid layout
 * so navigation feels instant.
 */
export default function Loading() {
  return (
    <div className="flex flex-col small:flex-row small:items-start pb-8 pt-3 content-container">
      <div className="mb-6 hidden small:block small:w-44 small:shrink-0">
        <div className="h-6 w-24 animate-pulse rounded bg-gray-100" />
      </div>
      <div className="w-full">
        <div className="mb-8">
          <div className="h-8 w-40 animate-pulse rounded bg-gray-100" />
        </div>
        <SkeletonProductGrid numberOfProducts={12} />
      </div>
    </div>
  )
}
