import { clx } from "@medusajs/ui"

const Divider = ({ className }: { className?: string }) => (
  <div
    className={clx("h-px w-full bg-[#E2E8F0] mt-1", className)}
  />
)

export default Divider
