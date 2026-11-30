import { deleteLineItem } from "@lib/data/cart"
import { Spinner, Trash } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { useState } from "react"

const DeleteButton = ({
  id,
  children,
  className,
  "data-testid": dataTestId,
}: {
  id: string
  children?: React.ReactNode
  className?: string
  "data-testid"?: string
}) => {
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async (id: string) => {
    setIsDeleting(true)
    await deleteLineItem(id).catch((err) => {
      setIsDeleting(false)
    })
  }

  return (
    <div className={clx("flex items-center", className)}>
      <button
        type="button"
        disabled={isDeleting}
        aria-label="Remove item from cart"
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-[#5B7080] transition-all duration-200 hover:bg-[#FDF3DE] hover:text-[#8A6414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DBA12C]/50 disabled:cursor-not-allowed disabled:opacity-60"
        onClick={() => handleDelete(id)}
        data-testid={dataTestId}
      >
        {isDeleting ? (
          <Spinner className="animate-spin" />
        ) : (
          <Trash className="h-3.5 w-3.5" aria-hidden />
        )}
        <span>{children}</span>
      </button>
    </div>
  )
}

export default DeleteButton
