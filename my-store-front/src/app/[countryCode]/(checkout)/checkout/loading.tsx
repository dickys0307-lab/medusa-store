const CheckoutLoading = () => {
  return (
    <div className="bg-white">
      <div className="content-container pb-8 pt-4 small:pb-12 small:pt-6">
        <div className="mb-7 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)] small:mb-9">
          <div className="h-1 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
          <div className="flex flex-col gap-6 p-5 small:flex-row small:items-center small:justify-between small:p-6">
            <div className="flex flex-col gap-2.5">
              <div className="brand-skeleton h-3 w-24 rounded-full" />
              <div className="brand-skeleton h-8 w-56" />
              <div className="brand-skeleton h-3 w-48" />
            </div>
            <div className="brand-skeleton h-9 w-full max-w-sm rounded-full small:w-80" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 small:grid-cols-[minmax(0,1fr)_390px] small:items-start large:gap-12">
          <div className="flex flex-col gap-5">
            {[0, 1, 2, 3].map((step) => (
              <div
                key={step}
                className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
              >
                <div className="flex items-center gap-3.5 px-5 py-4 sm:px-6 sm:py-5">
                  <div className="brand-skeleton h-9 w-9 rounded-full" />
                  <div className="flex flex-col gap-2">
                    <div className="brand-skeleton h-2.5 w-12 rounded-full" />
                    <div className="brand-skeleton h-4 w-36" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)]">
            <div className="h-1 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
            <div className="flex flex-col gap-4 p-5 small:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-2">
                  <div className="brand-skeleton h-3 w-24 rounded-full" />
                  <div className="brand-skeleton h-6 w-36" />
                </div>
                <div className="brand-skeleton h-6 w-16 rounded-full" />
              </div>
              <div className="my-2 h-px w-full bg-[#E2E8F0]" />
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <div className="brand-skeleton h-14 w-14 rounded-xl" />
                  <div className="flex flex-1 flex-col gap-2">
                    <div className="brand-skeleton h-3 w-2/3" />
                    <div className="brand-skeleton h-2.5 w-1/3" />
                  </div>
                  <div className="brand-skeleton h-3 w-16" />
                </div>
              ))}
              <div className="my-2 h-px w-full bg-[#E2E8F0]" />
              <div className="flex items-center justify-between">
                <div className="brand-skeleton h-5 w-20" />
                <div className="brand-skeleton h-6 w-28" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CheckoutLoading
