"use client"

import { setAddresses } from "@lib/data/cart"
import { BRAND_ACTION_BUTTON } from "@lib/brand"
import compareAddresses from "@lib/util/compare-addresses"
import { HttpTypes } from "@medusajs/types"
import { Text, useToggleState } from "@medusajs/ui"
import MapPin from "@modules/common/icons/map-pin"
import Spinner from "@modules/common/icons/spinner"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useActionState } from "react"
import BillingAddress from "../billing_address"
import CheckoutStep from "../checkout-step"
import ErrorMessage from "../error-message"
import ShippingAddress from "../shipping-address"
import { SubmitButton } from "../submit-button"

const Addresses = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "address"

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart?.shipping_address, cart?.billing_address)
      : true
  )

  const handleEdit = () => {
    router.push(pathname + "?step=address", { scroll: false })
  }

  const [message, formAction] = useActionState(setAddresses, null)

  const summary = cart?.shipping_address ? (
    <div className="grid grid-cols-1 gap-3 text-sm small:grid-cols-3">
      <div
        className="rounded-xl border border-[#E2E8F0] bg-white p-4"
        data-testid="shipping-address-summary"
      >
        <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
          <MapPin size={13} aria-hidden />
          Shipping address
        </div>
        <Text className="text-sm font-medium text-[#0F3B59]">
          {cart.shipping_address.first_name} {cart.shipping_address.last_name}
        </Text>
        <Text className="text-sm leading-6 text-[#5B7080]">
          {cart.shipping_address.address_1} {cart.shipping_address.address_2}
        </Text>
        <Text className="text-sm leading-6 text-[#5B7080]">
          {cart.shipping_address.postal_code}, {cart.shipping_address.city}
        </Text>
        <Text className="text-sm leading-6 text-[#5B7080]">
          {cart.shipping_address.country_code?.toUpperCase()}
        </Text>
      </div>

      <div
        className="rounded-xl border border-[#E2E8F0] bg-white p-4"
        data-testid="shipping-contact-summary"
      >
        <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
          Contact
        </div>
        <Text className="text-sm leading-6 text-[#5B7080]">
          {cart.shipping_address.phone}
        </Text>
        <Text className="break-all text-sm leading-6 text-[#0F3B59]">
          {cart.email}
        </Text>
      </div>

      <div
        className="rounded-xl border border-[#E2E8F0] bg-white p-4"
        data-testid="billing-address-summary"
      >
        <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
          Billing address
        </div>
        {sameAsBilling ? (
          <Text className="text-sm leading-6 text-[#5B7080]">
            Billing and delivery address are the same.
          </Text>
        ) : (
          <>
            <Text className="text-sm font-medium text-[#0F3B59]">
              {cart.billing_address?.first_name}{" "}
              {cart.billing_address?.last_name}
            </Text>
            <Text className="text-sm leading-6 text-[#5B7080]">
              {cart.billing_address?.address_1}{" "}
              {cart.billing_address?.address_2}
            </Text>
            <Text className="text-sm leading-6 text-[#5B7080]">
              {cart.billing_address?.postal_code}, {cart.billing_address?.city}
            </Text>
            <Text className="text-sm leading-6 text-[#5B7080]">
              {cart.billing_address?.country_code?.toUpperCase()}
            </Text>
          </>
        )}
      </div>
    </div>
  ) : (
    <div className="flex items-center gap-2 py-2 text-sm text-[#5B7080]">
      <Spinner />
      Loading address…
    </div>
  )

  return (
    <CheckoutStep
      step={1}
      title="Shipping address"
      isOpen={isOpen}
      isCompleted={!!cart?.shipping_address}
      onEdit={cart?.shipping_address ? handleEdit : undefined}
      summary={summary}
      data-testid="checkout-address-step"
    >
      <form action={formAction}>
        <ShippingAddress
          customer={customer}
          checked={sameAsBilling}
          onChange={toggleSameAsBilling}
          cart={cart}
        />

        {!sameAsBilling && (
          <div>
            <h3 className="pb-4 pt-8 text-lg font-semibold text-[#0F3B59]">
              Billing address
            </h3>

            <BillingAddress cart={cart} />
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 small:flex-row small:items-center small:justify-between">
          <p className="text-xs text-[#5B7080]">
            We use this address for delivery and order confirmation.
          </p>
          <SubmitButton
            className={BRAND_ACTION_BUTTON}
            data-testid="submit-address-button"
          >
            Continue to delivery
            <span aria-hidden className="ml-2">
              &#8594;
            </span>
          </SubmitButton>
        </div>

        <ErrorMessage error={message} data-testid="address-error-message" />
      </form>
    </CheckoutStep>
  )
}

export default Addresses
