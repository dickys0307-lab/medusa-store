import repeat from "@lib/util/repeat"
import { HttpTypes } from "@medusajs/types"

import Item from "@modules/order/components/item"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsProps = {
  order: HttpTypes.StoreOrder
}

const Items = ({ order }: ItemsProps) => {
  const items = order.items

  return (
    <div className="flex flex-col" data-testid="products-table">
      {items?.length ? (
        <ul className="divide-y divide-[#E2E8F0]">
          {items
            .slice()
            .sort((a, b) => {
              return (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
            })
            .map((item) => {
              return (
                <Item
                  key={item.id}
                  item={item}
                  currencyCode={order.currency_code}
                />
              )
            })}
        </ul>
      ) : (
        <ul className="divide-y divide-[#E2E8F0]">
          {repeat(3).map((i) => {
            return <SkeletonLineItem key={i} />
          })}
        </ul>
      )}
    </div>
  )
}

export default Items
