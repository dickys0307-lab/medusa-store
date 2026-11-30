const SkeletonOrderConfirmed = () => {
  return (
    <div className="min-h-[calc(100vh-64px)] bg-white">
      <div className="content-container max-w-6xl pb-10 pt-4 small:pb-16 small:pt-8">
        <div className="flex flex-col gap-8">
          <section className="relative overflow-hidden rounded-[30px] border border-[#E2E8F0] bg-white p-7 small:p-12">
            <span className="absolute inset-x-0 top-0 h-1 bg-[#DBA12C]" />
            <div className="flex flex-col gap-8 small:flex-row small:items-center small:justify-between">
              <div className="flex max-w-2xl flex-col gap-3">
                <div className="brand-skeleton h-6 w-32 rounded-full" />
                <div className="brand-skeleton h-10 w-72" />
                <div className="brand-skeleton h-4 w-80" />
                <div className="mt-3 flex gap-2">
                  <div className="brand-skeleton h-6 w-24 rounded-full" />
                  <div className="brand-skeleton h-6 w-28 rounded-full" />
                </div>
              </div>
              <div className="flex w-full flex-col gap-3 small:w-56">
                <div className="brand-skeleton-navy h-12 w-full rounded-circle" />
                <div className="brand-skeleton h-12 w-full rounded-circle" />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 small:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] small:items-start">
            <div className="flex flex-col gap-6">
              <section className="brand-card overflow-hidden !p-0">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-5 small:px-8">
                  <div className="flex flex-col gap-2">
                    <div className="brand-skeleton h-3 w-24" />
                    <div className="brand-skeleton h-5 w-32" />
                  </div>
                  <div className="brand-skeleton h-6 w-16 rounded-full" />
                </div>
                <ul className="divide-y divide-[#E2E8F0] px-6 py-2 small:px-8">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <li key={index} className="flex items-center gap-4 py-5">
                      <div className="brand-skeleton h-20 w-16 shrink-0 rounded-xl" />
                      <div className="flex flex-1 flex-col gap-2">
                        <div className="brand-skeleton h-4 w-2/5" />
                        <div className="brand-skeleton h-3 w-1/4" />
                        <div className="brand-skeleton h-4 w-16 rounded-full" />
                      </div>
                      <div className="brand-skeleton h-4 w-20" />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="brand-card">
                <div className="brand-skeleton h-3 w-28" />
                <div className="brand-skeleton mt-2 h-5 w-40" />
                <div className="mt-5 grid grid-cols-1 gap-3 xsmall:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-[#E2E8F0] px-4 py-3"
                    >
                      <div className="brand-skeleton h-3 w-24" />
                      <div className="brand-skeleton mt-2 h-4 w-32" />
                    </div>
                  ))}
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 xsmall:grid-cols-2">
                {Array.from({ length: 2 }).map((_, index) => (
                  <section key={index} className="brand-card">
                    <div className="brand-skeleton h-3 w-20" />
                    <div className="brand-skeleton mt-2 h-5 w-32" />
                    <div className="mt-5 flex flex-col gap-3">
                      <div className="brand-skeleton h-4 w-full" />
                      <div className="brand-skeleton h-4 w-4/5" />
                      <div className="brand-skeleton h-4 w-3/5" />
                    </div>
                  </section>
                ))}
              </div>
            </div>

            <aside className="flex flex-col gap-6">
              <section className="brand-card">
                <div className="brand-skeleton h-3 w-28" />
                <div className="brand-skeleton mt-2 h-5 w-32" />
                <div className="mt-6 flex flex-col gap-4">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between"
                    >
                      <div className="brand-skeleton h-3 w-20" />
                      <div className="brand-skeleton h-3 w-16" />
                    </div>
                  ))}
                </div>
                <div className="my-5 h-px w-full bg-[#E2E8F0]" />
                <div className="flex items-center justify-between">
                  <div className="brand-skeleton h-5 w-16" />
                  <div className="brand-skeleton h-6 w-24" />
                </div>
              </section>

              <section className="brand-card">
                <div className="brand-skeleton h-3 w-16" />
                <div className="brand-skeleton mt-2 h-5 w-28" />
                <div className="brand-skeleton mt-4 h-4 w-full" />
                <div className="mt-5 flex flex-col gap-2">
                  <div className="brand-skeleton h-11 w-full rounded-xl" />
                  <div className="brand-skeleton h-11 w-full rounded-xl" />
                </div>
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SkeletonOrderConfirmed
