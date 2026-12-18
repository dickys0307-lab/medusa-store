import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import VipVoucherPicker from "@modules/checkout/components/vip-voucher-picker"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import { BRAND_CARD } from "@lib/brand"
import { format } from "@lib/i18n"
import { getServerTranslations } from "@lib/i18n/server"
import type { StoreMembershipVoucher } from "@lib/data/membership"

const CheckoutSummary = async ({
  cart,
  vipVouchers = [],
}: {
  cart: any
  vipVouchers?: StoreMembershipVoucher[]
}) => {
  const { t } = await getServerTranslations()
  return (
    <aside className="relative">
      <div
        className={`${BRAND_CARD} sticky top-24 flex w-full flex-col overflow-hidden`}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
        <div className="flex flex-col p-5 small:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5B7080]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
                {t.checkout.yourOrder}
              </span>
              <h2 className="mt-2 text-xl font-semibold text-[#0F3B59]">
                {t.checkout.orderSummary}
              </h2>
            </div>
            <span className="rounded-full bg-[#EAF1F7] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59]">
              {format(t.checkout.itemCount, { count: cart.items?.length ?? 0 })}
            </span>
          </div>

          <Divider className="my-5" />

          <ItemsPreviewTemplate cart={cart} />

          <Divider className="my-5" />

          <VipVoucherPicker cart={cart} vouchers={vipVouchers} />

          {vipVouchers.length > 0 ? <Divider className="my-5" /> : null}

          <DiscountCode cart={cart} />

          <Divider className="my-5" />

          <CartTotals totals={cart} />

          <p className="mt-5 text-center text-[11px] text-[#8AA0AE]">
            {t.checkout.taxesShippingNote}
          </p>
        </div>
      </div>
    </aside>
  )
}

export default CheckoutSummary
