"use client"

import {
  applySavedAddressToCart,
  saveAddressAndApplyToCart,
} from "@lib/data/cart"
import compareAddresses from "@lib/util/compare-addresses"
import useToggleState from "@lib/hooks/use-toggle-state"
import { useTranslations } from "@lib/context/locale-context"
import { MapPin, Plus, Star } from "@medusajs/icons"
import { Button, Heading, Text, clx } from "@medusajs/ui"
import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter } from "next/navigation"
import { useActionState, useEffect, useMemo, useState, useTransition } from "react"

import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import Modal from "@modules/common/components/modal"
import RegionSelect from "@modules/common/components/region-select"
import Spinner from "@modules/common/icons/spinner"

type AddressPickerProps = {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer
}

const AddressPicker = ({ cart, customer }: AddressPickerProps) => {
  const t = useTranslations()
  const router = useRouter()
  const pathname = usePathname()
  const { state: isOpen, open, close } = useToggleState(false)

  const [isPending, startTransition] = useTransition()
  const [applyingId, setApplyingId] = useState<string | null>(null)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)

  const addresses = useMemo(
    () => customer.addresses ?? [],
    [customer.addresses]
  )

  const activeAddress = useMemo(() => {
    if (!cart?.shipping_address) {
      return undefined
    }
    return addresses.find((address) =>
      compareAddresses(address, cart.shipping_address)
    )
  }, [addresses, cart?.shipping_address])

  const contactEmail = cart?.email || customer.email || undefined

  const [formState, formAction] = useActionState(saveAddressAndApplyToCart, {
    success: false,
    error: null as string | null,
  })

  useEffect(() => {
    if (!isOpen) {
      setShowAddForm(false)
      setApplyError(null)
    }
  }, [isOpen])

  const closeAll = () => {
    setShowAddForm(false)
    setApplyError(null)
    close()
  }

  const handleApply = (address: HttpTypes.StoreCustomerAddress) => {
    if (isPending) {
      return
    }

    setApplyError(null)
    setApplyingId(address.id)

    startTransition(async () => {
      const result = await applySavedAddressToCart(address, contactEmail)
      setApplyingId(null)

      if (!result.success) {
        setApplyError(result.error ?? t.checkout.addressApplyError)
        return
      }

      closeAll()
      router.push(`${pathname}?step=delivery`, { scroll: false })
      router.refresh()
    })
  }

  return (
    <>
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {t.checkout.shippingAddress}
        </div>

        {cart?.shipping_address ? (
          <>
            <Text className="text-sm font-semibold text-[#0F3B59]">
              {cart.shipping_address.first_name} {cart.shipping_address.last_name}
              {activeAddress?.address_name && (
                <span className="ml-2 text-xs font-medium text-[#8A6414]">
                  ({activeAddress.address_name})
                </span>
              )}
            </Text>
            <Text className="text-sm leading-6 text-[#5B7080]">
              {cart.shipping_address.address_1}
              {cart.shipping_address.address_2 && `, ${cart.shipping_address.address_2}`}
            </Text>
            <Text className="text-sm leading-6 text-[#5B7080]">
              {cart.shipping_address.postal_code}, {cart.shipping_address.city}
            </Text>
            <Text className="text-sm leading-6 text-[#5B7080]">
              {cart.shipping_address.province && `${cart.shipping_address.province}, `}
              {cart.shipping_address.country_code?.toUpperCase()}
            </Text>
            <Text className="mt-1 text-sm leading-6 text-[#5B7080]">
              {cart.shipping_address.phone}
            </Text>
          </>
        ) : (
          <Text className="text-sm text-[#5B7080]">
            {t.checkout.pickerEmpty}
          </Text>
        )}

        <button
          type="button"
          onClick={open}
          className="mt-4 inline-flex min-h-[44px] items-center gap-x-2 rounded-circle border border-[#0F3B59]/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
          data-testid="choose-address-button"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {t.checkout.chooseAddress}
        </button>
      </div>

      <Modal
        isOpen={isOpen}
        close={closeAll}
        size="large"
        data-testid="address-picker-modal"
      >
        <Modal.Title>
          <Heading className="mb-2">
            {showAddForm ? t.checkout.pickerAddTitle : t.checkout.pickerTitle}
          </Heading>
        </Modal.Title>

        {showAddForm ? (
          <form action={formAction}>
            <input type="hidden" name="email" value={contactEmail ?? ""} />
            <input
              type="hidden"
              name="isDefaultShipping"
              value={addresses.length === 0 ? "true" : "false"}
            />
            <input type="hidden" name="country_code" value="id" />
            <Modal.Body>
              <div className="flex w-full flex-col gap-y-3">
                <div className="grid grid-cols-1 gap-3 small:grid-cols-2">
                  <Input
                    label={t.checkout.firstName}
                    name="first_name"
                    required
                    autoComplete="given-name"
                    data-testid="picker-first-name-input"
                  />
                  <Input
                    label={t.checkout.lastName}
                    name="last_name"
                    required
                    autoComplete="family-name"
                    data-testid="picker-last-name-input"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 small:grid-cols-2">
                  <Input
                    label={t.checkout.pickerPhoneNumber}
                    name="phone"
                    required
                    autoComplete="tel"
                    data-testid="picker-phone-input"
                  />
                  <Input
                    label={t.checkout.pickerAddressNameLabel}
                    name="address_name"
                    autoComplete="off"
                    data-testid="picker-address-name-input"
                  />
                </div>
                <Input
                  label={t.checkout.pickerFullAddress}
                  name="address_1"
                  required
                  autoComplete="address-line1"
                  data-testid="picker-address-input"
                />
                <RegionSelect />
                {formState.error && (
                  <div
                    className="text-small-regular py-2 font-medium text-[#0F3B59]"
                    data-testid="picker-error"
                  >
                    {formState.error}
                  </div>
                )}
              </div>
            </Modal.Body>
            <Modal.Footer>
              <div className="mt-6 flex gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowAddForm(false)}
                  className="h-10"
                  data-testid="picker-back-button"
                >
                  {t.common.back}
                </Button>
                <SubmitButton data-testid="picker-save-button">
                  {t.checkout.pickerSaveAndUse}
                </SubmitButton>
              </div>
            </Modal.Footer>
          </form>
        ) : (
          <>
            <Modal.Body>
              <div className="flex w-full flex-col gap-y-3">
                <div className="flex max-h-[52vh] w-full flex-col gap-y-3 overflow-y-auto pr-1">
                  {addresses.map((address) => {
                  const isActive = activeAddress?.id === address.id
                  const isApplying = applyingId === address.id

                  return (
                    <div
                      key={address.id}
                      className={clx(
                        "flex flex-col gap-3 rounded-xl border p-4 transition-colors small:flex-row small:items-start small:justify-between",
                        {
                          "border-[#0F3B59] bg-[#FBFDFE]": isActive,
                          "border-[#E2E8F0] bg-white": !isActive,
                        }
                      )}
                      data-testid="picker-address-card"
                    >
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <Text className="text-sm font-semibold text-[#0F3B59]">
                            {address.first_name} {address.last_name}
                          </Text>
                          {address.address_name && (
                            <span className="rounded-full bg-[#FDF3DE] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A6414]">
                              {address.address_name}
                            </span>
                          )}
                          {address.is_default_shipping && (
                            <span className="brand-badge-gold shrink-0">
                              {t.checkout.pickerDefault}
                            </span>
                          )}
                        </div>
                        <Text className="text-sm leading-6 text-[#5B7080]">
                          {address.address_1}
                          {address.address_2 && `, ${address.address_2}`}
                        </Text>
                        <Text className="text-sm leading-6 text-[#5B7080]">
                          {address.postal_code}, {address.city}
                        </Text>
                        <Text className="text-sm leading-6 text-[#5B7080]">
                          {address.province && `${address.province}, `}
                          {address.country_code?.toUpperCase()}
                        </Text>
                        {address.phone && (
                          <Text className="text-sm leading-6 text-[#5B7080]">
                            {address.phone}
                          </Text>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApply(address)}
                        disabled={isPending && !isApplying}
                        className={clx(
                          "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-x-2 rounded-circle px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                          isActive
                            ? "bg-[#0F3B59] text-white"
                            : "border border-[#0F3B59]/25 text-[#0F3B59] hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
                        )}
                        data-testid="picker-use-address-button"
                      >
                        {isApplying ? <Spinner /> : <Star />}
                        {isActive
                          ? t.checkout.pickerInUse
                          : t.checkout.pickerUseAddress}
                      </button>
                    </div>
                  )
                })}
                </div>
                {applyError && (
                  <div
                    className="text-small-regular py-2 font-medium text-[#0F3B59]"
                    data-testid="picker-apply-error"
                  >
                    {applyError}
                  </div>
                )}
              </div>
            </Modal.Body>
            <Modal.Footer>
              <div className="mt-6 flex w-full items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowAddForm(true)}
                  className="h-10"
                  data-testid="picker-add-new-button"
                >
                  <Plus />
                  <span className="ml-2">{t.checkout.pickerAddNew}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={closeAll}
                  className="h-10"
                  data-testid="picker-cancel-button"
                >
                  {t.common.close}
                </Button>
              </div>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </>
  )
}

export default AddressPicker
