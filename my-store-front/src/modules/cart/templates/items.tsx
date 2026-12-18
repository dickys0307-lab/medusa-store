import repeat from "@lib/util/repeat"
import { HttpTypes } from "@medusajs/types"
import { format } from "@lib/i18n"
import { getServerTranslations } from "@lib/i18n/server"

import Item from "@modules/cart/components/item"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsTemplateProps = {
  cart?: HttpTypes.StoreCart
}

const ItemsTemplate = async ({ cart }: ItemsTemplateProps) => {
  const { t } = await getServerTranslations()
  const items = cart?.items
  return (
    <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)]">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="h-5 w-1 rounded-full bg-[#DBA12C]" />
          <h2 className="text-lg font-semibold text-[#0F3B59]">
            {t.cart.yourItems}
          </h2>
        </div>
        <span className="rounded-full bg-[#EAF1F7] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59]">
          {format(t.cart.itemCount, { count: items?.length ?? 0 })}
        </span>
      </div>
      <div className="divide-y divide-[#E2E8F0]">
        {items
          ? items
              .sort((a, b) => {
                return (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
              })
              .map((item) => {
                return (
                  <Item
                    key={item.id}
                    item={item}
                    currencyCode={cart?.currency_code}
                  />
                )
              })
          : repeat(5).map((i) => {
              return <SkeletonLineItem key={i} />
            })}
      </div>
    </section>
  )
}

export default ItemsTemplate
