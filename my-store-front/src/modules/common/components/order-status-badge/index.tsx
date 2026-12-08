import { clx } from "@medusajs/ui"

import {
  CustomerOrderStatus,
  ORDER_STATUS_BADGE_CLASS,
  ORDER_STATUS_DOT_CLASS,
  ORDER_STATUS_META,
} from "@lib/util/order-status"

type OrderStatusBadgeProps = {
  status: CustomerOrderStatus
  withDot?: boolean
  className?: string
  "data-testid"?: string
}

/**
 * Soft pill badge for a customer-facing order status. Colours are shared with
 * the timeline + tabs through `@lib/util/order-status`.
 */
const OrderStatusBadge = ({
  status,
  withDot = true,
  className,
  "data-testid": dataTestId,
}: OrderStatusBadgeProps) => {
  const meta = ORDER_STATUS_META[status]

  return (
    <span
      className={clx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
        ORDER_STATUS_BADGE_CLASS[meta.tone],
        className
      )}
      data-testid={dataTestId}
      data-status={status}
    >
      {withDot && (
        <span
          className={clx(
            "h-1.5 w-1.5 rounded-full",
            ORDER_STATUS_DOT_CLASS[meta.tone]
          )}
          aria-hidden
        />
      )}
      {meta.label}
    </span>
  )
}

export default OrderStatusBadge
