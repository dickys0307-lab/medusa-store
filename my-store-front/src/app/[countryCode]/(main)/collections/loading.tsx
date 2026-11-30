import repeat from "@lib/util/repeat"

const SkeletonCard = () => (
  <div className="flex h-full flex-col overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white">
    <div className="brand-skeleton aspect-[4/5] w-full rounded-none" />
    <div className="flex flex-1 flex-col gap-2 p-4">
      <div className="brand-skeleton h-3 w-1/2 rounded-full" />
      <div className="brand-skeleton h-3 w-3/4 rounded-full" />
      <div className="brand-skeleton mt-auto h-4 w-20 rounded-full" />
    </div>
    <div className="p-4 pt-0">
      <div className="brand-skeleton h-[42px] w-full rounded-full" />
    </div>
  </div>
)

export default function Loading() {
  return (
    <div className="content-container pb-5 pt-2 small:pt-3">
      <div className="flex flex-col gap-4 pb-5 small:flex-row small:items-end small:justify-between small:pb-6">
        <div className="flex flex-col gap-3">
          <div className="brand-skeleton h-3 w-28 rounded-full" />
          <div className="brand-skeleton h-9 w-52 rounded-full" />
          <div className="brand-skeleton h-4 w-80 max-w-full rounded-full" />
        </div>
        <div className="brand-skeleton h-11 w-full rounded-full small:max-w-sm" />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <div className="brand-skeleton h-5 w-40 rounded-full" />
        <div className="brand-skeleton h-3 w-24 rounded-full" />
      </div>

      <ul className="grid grid-cols-1 gap-4 pb-5 xsmall:grid-cols-2 medium:grid-cols-3 small:pb-6">
        {repeat(3).map((i) => (
          <li key={i}>
            <div className="brand-skeleton h-[124px] w-full rounded-[20px]" />
          </li>
        ))}
      </ul>

      <div className="border-t border-[#E2E8F0] pt-4 small:pt-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="brand-skeleton h-5 w-36 rounded-full" />
          <div className="brand-skeleton h-9 w-32 rounded-full" />
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 xsmall:grid-cols-3 small:grid-cols-4 medium:grid-cols-6">
          {repeat(12).map((i) => (
            <li key={i}>
              <SkeletonCard />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
