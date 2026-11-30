import { Container } from "@medusajs/ui"

const SkeletonProductPreview = () => {
  return (
    <div className="animate-pulse overflow-hidden rounded-[22px] border border-gray-100 bg-white">
      <Container className="aspect-square w-full bg-gray-100 bg-ui-bg-subtle" />
      <div className="flex flex-col gap-2 p-4">
        <div className="h-4 w-4/5 rounded bg-gray-100" />
        <div className="h-3 w-2/5 rounded bg-gray-100" />
        <div className="mt-3 flex items-center justify-between">
          <div className="h-5 w-1/3 rounded bg-gray-100" />
          <div className="h-5 w-1/4 rounded-circle bg-gray-100" />
        </div>
        <div className="mt-2 h-10 w-full rounded-circle bg-gray-100" />
      </div>
    </div>
  )
}

export default SkeletonProductPreview
