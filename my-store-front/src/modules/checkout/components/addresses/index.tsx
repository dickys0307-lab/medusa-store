"use client"

import {
  applyCartContactEmail,
  applySavedAddressToCart,
  setAddresses,
} from "@lib/data/cart"
import { BRAND_ACTION_BUTTON } from "@lib/brand"
import { useTranslations } from "@lib/context/locale-context"
import compareAddresses from "@lib/util/compare-addresses"
import { resolveDefaultCustomerAddress } from "@lib/util/address-metadata"
import { HttpTypes } from "@medusajs/types"
import { Text, useToggleState } from "@medusajs/ui"
import MapPin from "@modules/common/icons/map-pin"
import Spinner from "@modules/common/icons/spinner"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useActionState, useEffect, useMemo, useRef } from "react"
import BillingAddress from "../billing_address"
import CheckoutStep from "../checkout-step"
import ErrorMessage from "../error-message"
import ShippingAddress from "../shipping-address"
import { SubmitButton } from "../submit-button"

type AddressShape = {
  address_1?: string | null
  city?: string | null
  postal_code?: string | null
  country_code?: string | null
}

/** A saved address is only usable for auto-fill once ongkir can be priced. */
const hasUsableAddressDetails = (address?: AddressShape | null) =>
  Boolean(address?.address_1?.trim() && address?.city?.trim())

/**
 * A shipping address is "complete" only when every field the delivery step
 * needs is present. A cart carrying just a country code (which renders as the
 * bare ", ID") counts as incomplete so the saved address can replace it.
 */
const isCompleteShippingAddress = (address?: AddressShape | null) =>
  Boolean(
    address?.address_1?.trim() &&
      address?.city?.trim() &&
      address?.postal_code?.trim() &&
      address?.country_code?.trim()
  )

const Addresses = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const t = useTranslations()
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const activeStep = searchParams.get("step")
  const isOpen = activeStep === "address"

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart?.shipping_address, cart?.billing_address)
      : true
  )

  // Flipped the moment the shopper presses "Edit" so the auto-advance logic
  // below never yanks them back out of the form they deliberately opened.
  const editingAddress = useRef(false)

  const handleEdit = () => {
    editingAddress.current = true
    router.push(pathname + "?step=address", { scroll: false })
  }

  const [message, formAction] = useActionState(setAddresses, null)

  const regionCountryCodes = useMemo(
    () => cart?.region?.countries?.map((c) => c.iso_2),
    [cart?.region]
  )

  const preferredAddress = useMemo(
    () => resolveDefaultCustomerAddress(customer?.addresses, regionCountryCodes),
    [customer?.addresses, regionCountryCodes]
  )

  // Guards so the auto-apply + auto-advance logic runs at most once per mount.
  const autoFillAttempted = useRef(false)

  // Auto-apply the customer's default address + account email so a signed-in
  // shopper never has to retype a saved address, then advance straight to Step 2
  // so Step 1 collapses into its filled summary. It only acts while the address
  // step (or the bare entry URL) is active and bails out the instant the shopper
  // moves on to a later step or opens the form themselves to edit.
  useEffect(() => {
    if (autoFillAttempted.current || !customer || !cart) {
      return
    }

    // Never pull the shopper back out of a later step they already reached.
    if (
      activeStep === "delivery" ||
      activeStep === "payment" ||
      activeStep === "review"
    ) {
      return
    }

    const email = cart.email || customer.email || undefined

    const addressComplete = isCompleteShippingAddress(cart.shipping_address)
    const savedAddress = hasUsableAddressDetails(preferredAddress)
      ? preferredAddress
      : undefined

    // Shipping address missing or incomplete (e.g. a cart carrying only the
    // bare ", ID") → seed it from the default saved address and jump to Step 2.
    if (!addressComplete && savedAddress) {
      autoFillAttempted.current = true

      applySavedAddressToCart(savedAddress, email, {
        keepExistingBillingAddress: hasUsableAddressDetails(cart.billing_address),
      }).then((result) => {
        if (result.success) {
          router.push(`${pathname}?step=delivery`, { scroll: false })
          router.refresh()
        }
      })
      return
    }

    // Address already complete and the shopper did not open the form to edit it
    // → make sure the active step is 2. DELIVERY, not the collapsed 1. ADDRESS.
    if (
      addressComplete &&
      !editingAddress.current &&
      activeStep !== "delivery"
    ) {
      router.push(`${pathname}?step=delivery`, { scroll: false })
      return
    }

    // Address present but the account email is still missing → sync it without
    // touching the (possibly manually picked) address.
    if (!cart.email && customer.email) {
      autoFillAttempted.current = true

      applyCartContactEmail(customer.email).then((result) => {
        if (result.success) {
          router.refresh()
        }
      })
    }
  }, [cart, customer, preferredAddress, router, pathname, activeStep])

  const summary = cart?.shipping_address ? (
    <div className="grid grid-cols-1 gap-3 text-sm small:grid-cols-3">
      <div
        className="rounded-xl border border-[#E2E8F0] bg-white p-4"
        data-testid="shipping-address-summary"
      >
        <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
          <MapPin size={13} aria-hidden />
          {t.checkout.shippingAddress}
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
          {t.checkout.contact}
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
          {t.checkout.billingAddress}
        </div>
        {sameAsBilling ? (
          <Text className="text-sm leading-6 text-[#5B7080]">
            {t.checkout.billingSameNote}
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
      {t.checkout.loadingAddress}
    </div>
  )

  return (
    <CheckoutStep
      step={1}
      title={t.checkout.shippingAddress}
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
              {t.checkout.billingAddress}
            </h3>

            <BillingAddress cart={cart} />
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 small:flex-row small:items-center small:justify-between">
          <p className="text-xs text-[#5B7080]">
            {t.checkout.addressFormNote}
          </p>
          <SubmitButton
            className={BRAND_ACTION_BUTTON}
            data-testid="submit-address-button"
          >
            {t.checkout.continueToDelivery}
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
