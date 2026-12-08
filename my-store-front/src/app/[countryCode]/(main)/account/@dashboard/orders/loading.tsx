const TAB_WIDTHS = [96, 150, 118, 104, 104]

const OrderCardSkeleton = () => (
  <div className="overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white">
    <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4">
      <div className="flex flex-col gap-2">
        <span className="brand-skeleton h-2.5 w-16" />
        <span className="brand-skeleton-navy h-5 w-24" />
        <span className="brand-skeleton h-3 w-20" />
      </div>
      <span className="brand-skeleton h-6 w-28 rounded-full" />
    </div>

    <div className="flex flex-col divide-y divide-[#F1F5F9] px-5">
      {[0, 1].map((row) => (
        <div key={row} className="flex items-center gap-3.5 py-4">
          <span className="brand-skeleton-navy h-14 w-14 rounded-xl" />
          <div className="flex flex-1 flex-col gap-2">
            <span className="brand-skeleton h-3.5 w-1/2" />
            <span className="brand-skeleton h-3 w-1/3" />
          </div>
          <span className="brand-skeleton h-3 w-8" />
        </div>
      ))}
    </div>

    <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#FCFDFE] px-5 py-4">
      <div className="flex flex-col gap-2">
        <span className="brand-skeleton h-2.5 w-20" />
        <span className="brand-skeleton-navy h-5 w-24" />
      </div>
      <span className="brand-skeleton-navy h-10 w-32 rounded-full" />
    </div>
  </div>
)

const OrdersLoading = () => (
  <div className="flex flex-col gap-6" data-testid="orders-loading">
    <div className="flex flex-col gap-y-3">
      <span className="brand-skeleton-navy h-3 w-20" />
      <span className="brand-skeleton-navy h-7 w-48" />
      <span className="brand-skeleton h-3.5 w-full max-w-xl" />
      <span className="brand-skeleton h-3.5 w-2/3 max-w-md" />
    </div>

    <div className="flex flex-col gap-5">
      <div className="no-scrollbar flex items-center gap-2 overflow-hidden">
        {TAB_WIDTHS.map((width, index) => (
          <span
            key={`${width}-${index}`}
            className="brand-skeleton h-10 rounded-circle"
            style={{ width }}
          />
        ))}
      </div>

      <div className="flex w-full flex-col gap-4">
        <OrderCardSkeleton />
        <OrderCardSkeleton />
      </div>
    </div>

    <div className="brand-card flex flex-col gap-3">
      <span className="brand-skeleton-navy h-5 w-40" />
      <span className="brand-skeleton h-11 w-full rounded-xl" />
      <span className="brand-skeleton h-11 w-40 rounded-circle" />
    </div>
  </div>
)

export default OrdersLoading
