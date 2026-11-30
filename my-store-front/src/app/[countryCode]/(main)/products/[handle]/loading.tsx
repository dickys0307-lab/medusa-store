import repeat from "@lib/util/repeat"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"

/**
 * PDP skeleton mirroring the split-screen layout (gallery left, details right)
 * so navigating to a product never shows a blank screen.
 */
export default function Loading() {
  return (
    <div className="content-container pb-10 pt-2 small:pb-14 small:pt-4">
      <div
        className="mx-auto grid max-w-[1120px] grid-cols-1 gap-x-10 gap-y-8 small:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] small:items-start"
        data-testid="product-loader"
      >
        <div className="min-w-0">
          <div className="flex flex-col-reverse items-center gap-3 small:flex-row small:items-start small:justify-center">
            <div className="flex gap-2 small:w-[72px] small:flex-col">
              {repeat(4).map((i) => (
                <div
                  key={i}
                  className="brand-skeleton h-14 w-14 shrink-0 rounded-[12px] small:h-[72px] small:w-[72px]"
                />
              ))}
            </div>
            <div className="brand-skeleton aspect-[4/5] w-full max-w-[520px] flex-1 rounded-[26px]" />
          </div>
        </div>

        <div className="flex w-full flex-col gap-y-5">
          <div className="brand-skeleton h-3 w-32 rounded-full" />
          <div className="brand-skeleton h-10 w-4/5 rounded-full" />
          <div className="brand-skeleton h-4 w-full rounded-full" />
          <div className="brand-skeleton h-4 w-2/3 rounded-full" />
          <div className="brand-skeleton mt-2 h-24 w-full rounded-2xl" />
          <div className="brand-skeleton h-12 w-full rounded-full" />
          <div className="brand-skeleton h-14 w-full rounded-2xl" />
        </div>
      </div>

      <div className="mx-auto mt-6 max-w-[1120px] small:mt-9">
        <SkeletonRelatedProducts />
      </div>
    </div>
  )
}
