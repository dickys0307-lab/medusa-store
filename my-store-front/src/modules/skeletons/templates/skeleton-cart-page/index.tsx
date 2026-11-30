import repeat from "@lib/util/repeat"

const SkeletonCartPage = () => {
  return (
    <div className="min-h-[60vh] bg-white">
      <div className="content-container pb-10 pt-4 small:pb-14 small:pt-6">
        <div className="mb-9 flex flex-col gap-5 small:flex-row small:items-end small:justify-between">
          <div className="flex items-start gap-4">
            <div className="brand-skeleton hidden h-12 w-12 shrink-0 rounded-2xl small:block" />
            <div className="flex flex-col gap-3">
              <div className="brand-skeleton h-3 w-28 rounded-full" />
              <div className="brand-skeleton h-9 w-52" />
              <div className="brand-skeleton h-4 w-72" />
            </div>
          </div>
          <div className="brand-skeleton h-10 w-48 rounded-full" />
        </div>

        <div className="grid grid-cols-1 gap-8 small:grid-cols-[minmax(0,1fr)_390px] small:items-start large:gap-12">
          <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <div className="h-5 w-1 rounded-full bg-[#DBA12C]" />
                <div className="brand-skeleton h-5 w-28" />
              </div>
              <div className="brand-skeleton h-6 w-20 rounded-full" />
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {repeat(3).map((index) => (
                <div key={index} className="flex gap-4 px-5 py-5 sm:px-6">
                  <div className="brand-skeleton h-20 w-20 shrink-0 rounded-xl sm:h-24 sm:w-24" />
                  <div className="flex flex-1 flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-1 flex-col gap-2">
                        <div className="brand-skeleton h-4 w-2/5" />
                        <div className="brand-skeleton h-3 w-1/4" />
                      </div>
                      <div className="brand-skeleton h-4 w-20" />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="brand-skeleton h-10 w-36 rounded-full" />
                      <div className="brand-skeleton hidden h-8 w-20 sm:block" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)] small:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-2">
                <div className="brand-skeleton h-3 w-28 rounded-full" />
                <div className="brand-skeleton h-6 w-24" />
              </div>
              <div className="brand-skeleton h-6 w-16 rounded-full" />
            </div>
            <div className="my-5 h-px w-full bg-[#E2E8F0]" />
            <div className="flex flex-col gap-3">
              {repeat(4).map((index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="brand-skeleton h-3 w-24" />
                  <div className="brand-skeleton h-3 w-16" />
                </div>
              ))}
            </div>
            <div className="my-5 h-px w-full bg-[#E2E8F0]" />
            <div className="flex items-center justify-between">
              <div className="brand-skeleton h-5 w-20" />
              <div className="brand-skeleton h-6 w-28" />
            </div>
            <div className="brand-skeleton mt-6 h-12 w-full rounded-full" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default SkeletonCartPage
