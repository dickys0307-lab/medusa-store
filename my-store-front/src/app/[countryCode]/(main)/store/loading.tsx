import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"

/**
 * Store page skeleton: mirrors the catalog browser layout (header + search /
 * sort bar + filter sidebar + dense product grid) so navigation feels instant.
 */
export default function Loading() {
  return (
    <div className="w-full bg-white">
      <div className="content-container pb-5 pt-2 small:pb-6 small:pt-3">
        <div className="flex flex-col gap-3">
          <div className="brand-skeleton h-3 w-24 rounded-full" />
          <div className="brand-skeleton h-9 w-52 rounded-full" />
        </div>
      </div>

      <div className="border-t border-[#E2E8F0]">
        <div className="content-container py-4 small:py-6">
          <div className="flex flex-col gap-3">
            <div className="brand-skeleton h-11 w-full rounded-full" />
            <div className="flex items-center justify-between gap-3">
              <div className="brand-skeleton h-9 w-64 max-w-full rounded-full" />
              <div className="brand-skeleton hidden h-4 w-24 rounded-full small:block" />
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-6 small:flex-row small:items-start">
            <aside className="hidden small:block small:w-[264px] small:shrink-0">
              <div className="brand-skeleton h-[320px] w-full rounded-[18px]" />
            </aside>

            <div className="min-w-0 flex-1">
              <SkeletonProductGrid numberOfProducts={12} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
