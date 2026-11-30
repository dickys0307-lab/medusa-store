import { ArrowUpRightMini } from "@medusajs/icons"
import LocalizedClientLink from "../localized-client-link"

type InteractiveLinkProps = {
  href: string
  children?: React.ReactNode
  onClick?: () => void
}

const InteractiveLink = ({
  href,
  children,
  onClick,
  ...props
}: InteractiveLinkProps) => {
  return (
    <LocalizedClientLink
      className="group inline-flex items-center gap-x-1 text-sm font-semibold text-[#0F3B59] underline decoration-[#DBA12C] decoration-2 underline-offset-4 transition-colors hover:text-[#8A6414]"
      href={href}
      onClick={onClick}
      {...props}
    >
      {children}
      <ArrowUpRightMini
        className="transition-transform duration-150 ease-in-out group-hover:rotate-45"
        color="#0F3B59"
      />
    </LocalizedClientLink>
  )
}

export default InteractiveLink
