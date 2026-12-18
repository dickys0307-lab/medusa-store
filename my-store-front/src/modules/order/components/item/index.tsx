"use client"

import { HttpTypes } from "@medusajs/types"

import { useTranslations } from "@lib/context/locale-context"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import Thumbnail from "@modules/products/components/thumbnail"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  currencyCode: string
}

const Item = ({ item, currencyCode }: ItemProps) => {
  const t = useTranslations()
  return (
    <li
      className="flex items-center gap-4 py-5 first:pt-4 last:pb-4"
      data-testid="product-row"
    >
      <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
        <Thumbnail thumbnail={item.thumbnail} size="full" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className="truncate text-sm font-semibold text-[#0F3B59]"
          data-testid="product-name"
        >
          {item.product_title ?? item.title}
        </span>
        <LineItemOptions
          variant={item.variant}
          data-testid="product-variant"
        />
        <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-[#EAF1F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F3B59]">
          {t.order.qtyLabel}
          <span data-testid="product-quantity">{item.quantity}</span>
        </span>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1 text-right">
        <LineItemPrice item={item} style="tight" currencyCode={currencyCode} />
        <div className="text-[11px] text-[#5B7080]">
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
          <span className="sr-only"> {t.order.eachLabel}</span>
        </div>
      </div>
    </li>
  )
}

export default Item
