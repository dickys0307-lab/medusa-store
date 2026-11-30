const SkeletonAccount = () => {
  return (
    <div className="min-h-[calc(100vh-64px)] bg-white">
      <div className="content-container max-w-6xl pb-10 pt-4 small:pb-16 small:pt-8">
        <div className="grid grid-cols-1 gap-6 small:grid-cols-[260px_minmax(0,1fr)] small:items-start">
          <aside className="hidden small:block">
            <div className="overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white">
              <div className="flex items-center gap-3 border-b border-[#E2E8F0] px-5 py-5">
                <div className="brand-skeleton-navy h-12 w-12 rounded-circle" />
                <div className="flex flex-1 flex-col gap-2">
                  <div className="brand-skeleton h-3.5 w-28" />
                  <div className="brand-skeleton h-3 w-36" />
                </div>
              </div>
              <div className="flex flex-col gap-1 p-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5"
                  >
                    <div className="brand-skeleton-navy h-5 w-5 rounded" />
                    <div className="brand-skeleton h-3.5 w-24" />
                  </div>
                ))}
              </div>
            </div>
          </aside>

          <main className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <div className="brand-skeleton h-3 w-20" />
              <div className="brand-skeleton h-8 w-56" />
              <div className="brand-skeleton h-4 w-80 max-w-full" />
            </div>

            <div className="grid grid-cols-1 gap-4 xsmall:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="brand-card !p-5">
                  <div className="brand-skeleton h-3 w-24" />
                  <div className="brand-skeleton mt-3 h-8 w-20" />
                  <div className="brand-skeleton mt-4 h-1.5 w-full rounded-full" />
                </div>
              ))}
            </div>

            <div className="brand-card">
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-2">
                  <div className="brand-skeleton h-3 w-16" />
                  <div className="brand-skeleton h-5 w-32" />
                </div>
                <div className="brand-skeleton h-4 w-12" />
              </div>

              <div className="mt-5 flex flex-col gap-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] px-4 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="brand-skeleton-navy h-10 w-10 rounded-circle" />
                      <div className="flex flex-col gap-2">
                        <div className="brand-skeleton h-3.5 w-24" />
                        <div className="brand-skeleton h-3 w-20" />
                      </div>
                    </div>
                    <div className="brand-skeleton h-4 w-16" />
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}

export default SkeletonAccount
