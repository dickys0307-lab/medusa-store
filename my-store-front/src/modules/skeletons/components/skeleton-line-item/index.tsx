const SkeletonLineItem = () => {
  return (
    <li className="flex items-center gap-4 py-5">
      <div className="brand-skeleton h-20 w-16 shrink-0 rounded-xl" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="brand-skeleton h-4 w-2/5" />
        <div className="brand-skeleton h-3 w-1/4" />
        <div className="brand-skeleton h-4 w-16 rounded-full" />
      </div>
      <div className="flex flex-col items-end gap-2">
        <div className="brand-skeleton h-4 w-20" />
        <div className="brand-skeleton h-3 w-14" />
      </div>
    </li>
  )
}

export default SkeletonLineItem
