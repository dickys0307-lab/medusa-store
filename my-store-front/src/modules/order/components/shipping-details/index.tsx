import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

import { BRAND_SLATE, BRAND_WARM_GRAY } from "@lib/brand"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
}

const Block = ({
  title,
  children,
  testId,
}: {
  title: string
  children: React.ReactNode
  testId?: string
}) => (
  <div className="flex flex-col gap-1" data-testid={testId}>
    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
      {title}
    </span>
    <div className="text-sm leading-6 text-[#0F3B59]">{children}</div>
  </div>
)

const ShippingDetails = ({ order }: ShippingDetailsProps) => {
  return (
    <div>
      <span className="brand-eyebrow">Delivery</span>
      <h2 className="mb-5 mt-1 text-xl font-semibold text-[#0F3B59]">
        Shipping details
      </h2>

      <div className="flex flex-col gap-4">
        <Block title="Shipping address" testId="shipping-address-summary">
          <p className="font-semibold">
            {order.shipping_address?.first_name}{" "}
            {order.shipping_address?.last_name}
          </p>
          <p style={{ color: BRAND_SLATE }}>
            {order.shipping_address?.address_1}{" "}
            {order.shipping_address?.address_2}
          </p>
          <p style={{ color: BRAND_SLATE }}>
            {order.shipping_address?.postal_code},{" "}
            {order.shipping_address?.city}
          </p>
          <p style={{ color: BRAND_SLATE }}>
            {order.shipping_address?.country_code?.toUpperCase()}
          </p>
        </Block>

        <div
          className="h-px w-full"
          style={{ backgroundColor: BRAND_WARM_GRAY }}
          aria-hidden
        />

        <Block title="Contact" testId="shipping-contact-summary">
          <p style={{ color: BRAND_SLATE }}>
            {order.shipping_address?.phone || "—"}
          </p>
          <p style={{ color: BRAND_SLATE }}>{order.email}</p>
        </Block>

        <div
          className="h-px w-full"
          style={{ backgroundColor: BRAND_WARM_GRAY }}
          aria-hidden
        />

        <Block title="Method" testId="shipping-method-summary">
          <p className="font-semibold">
            {order.shipping_methods?.[0]?.name}
          </p>
          <p style={{ color: BRAND_SLATE }}>
            {convertToLocale({
              amount: order.shipping_methods?.[0]?.total ?? 0,
              currency_code: order.currency_code,
            })}
          </p>
        </Block>
      </div>
    </div>
  )
}

export default ShippingDetails
