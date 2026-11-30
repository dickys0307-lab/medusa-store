const SkeletonOrderDetails = () => {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
        <div className="flex flex-col gap-2">
          <div className="brand-skeleton h-3 w-20" />
          <div className="brand-skeleton h-8 w-48" />
          <div className="brand-skeleton h-4 w-36" />
        </div>
        <div className="brand-skeleton h-10 w-36 rounded-circle" />
      </div>

      <div className="grid grid-cols-1 gap-6 small:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] small:items-start">
        <div className="flex flex-col gap-6">
          <section className="brand-card overflow-hidden !p-0">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-5 small:px-8">
              <div className="flex flex-col gap-2">
                <div className="brand-skeleton h-3 w-16" />
                <div className="brand-skeleton h-5 w-36" />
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
        </div>

        <aside className="flex flex-col gap-6">
          <section className="brand-card">
            <div className="brand-skeleton h-3 w-16" />
            <div className="brand-skeleton mt-2 h-5 w-32" />
            <div className="mt-6 flex flex-col gap-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center justify-between">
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
        </aside>
      </div>
    </div>
  )
}

export default SkeletonOrderDetails
