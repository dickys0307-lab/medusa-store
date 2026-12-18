"use client"

import { Plus } from "@medusajs/icons"
import { Button, Heading } from "@medusajs/ui"
import { useEffect, useState, useActionState } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import CountrySelect from "@modules/checkout/components/country-select"
import Input from "@modules/common/components/input"
import RegionSelect from "@modules/common/components/region-select"
import Modal from "@modules/common/components/modal"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { HttpTypes } from "@medusajs/types"
import { addCustomerAddress } from "@lib/data/customer"
import { useTranslations } from "@lib/context/locale-context"

const AddAddress = ({
  region,
  addresses,
}: {
  region: HttpTypes.StoreRegion
  addresses: HttpTypes.StoreCustomerAddress[]
}) => {
  const t = useTranslations()
  const [successState, setSuccessState] = useState(false)
  const { state, open, close: closeModal } = useToggleState(false)

  const [formState, formAction] = useActionState(addCustomerAddress, {
    isDefaultShipping: addresses.length === 0,
    success: false,
    error: null,
  })

  const close = () => {
    setSuccessState(false)
    closeModal()
  }

  useEffect(() => {
    if (successState) {
      close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [successState])

  useEffect(() => {
    if (formState.success) {
      setSuccessState(true)
    }
  }, [formState])

  return (
    <>
      <button
        className="group flex h-full min-h-[220px] w-full flex-col justify-between rounded-[22px] border border-dashed border-[#0F3B59]/30 bg-white p-6 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0F3B59] hover:shadow-[0_18px_40px_-34px_rgba(15,59,89,0.5)]"
        onClick={open}
        data-testid="add-address-button"
      >
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            {t.account.addressBook}
          </span>
          <span className="mt-1 block text-lg font-semibold text-[#0F3B59]">
            {t.account.newAddress}
          </span>
          <span className="mt-1 block text-sm text-[#5B7080]">
            {t.account.addAddressHint}
          </span>
        </div>
        <span className="flex h-12 w-12 items-center justify-center rounded-circle bg-[#FDF3DE] text-[#8A6414] transition-transform duration-300 group-hover:rotate-90">
          <Plus />
        </span>
      </button>

      <Modal isOpen={state} close={close} data-testid="add-address-modal">
        <Modal.Title>
          <Heading className="mb-2">{t.account.addAddress}</Heading>
        </Modal.Title>
        <form action={formAction}>
          <Modal.Body>
            <div className="flex flex-col gap-y-2">
              <div className="grid grid-cols-2 gap-x-2">
                <Input
                  label={t.account.firstName}
                  name="first_name"
                  required
                  autoComplete="given-name"
                  data-testid="first-name-input"
                />
                <Input
                  label={t.account.lastName}
                  name="last_name"
                  required
                  autoComplete="family-name"
                  data-testid="last-name-input"
                />
              </div>
              <Input
                label={t.checkout.pickerAddressNameLabel}
                name="address_name"
                autoComplete="off"
                data-testid="address-name-input"
              />
              <Input
                label={t.checkout.address}
                name="address_1"
                required
                autoComplete="address-line1"
                data-testid="address-1-input"
              />
              <RegionSelect />
              <CountrySelect
                region={region}
                name="country_code"
                required
                autoComplete="country"
                data-testid="country-select"
              />
              <Input
                label={t.account.phone}
                name="phone"
                autoComplete="phone"
                data-testid="phone-input"
              />
            </div>
            <label className="mt-4 flex cursor-pointer items-center gap-x-3">
              <input
                type="checkbox"
                name="is_default"
                defaultChecked={addresses.length === 0}
                className="h-4 w-4 rounded border-[#E2E8F0] text-[#0F3B59] focus:ring-[#0F3B59]"
                data-testid="is-default-checkbox"
              />
              <span className="text-sm text-[#5B7080]">
                {t.account.setAsDefault}
              </span>
            </label>
            {formState.error && (
              <div
                className="text-small-regular py-2 font-medium text-[#0F3B59]"
                data-testid="address-error"
              >
                {formState.error}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <div className="flex gap-3 mt-6">
              <Button
                type="reset"
                variant="secondary"
                onClick={close}
                className="h-10"
                data-testid="cancel-button"
              >
                {t.common.cancel}
              </Button>
              <SubmitButton data-testid="save-button">{t.common.save}</SubmitButton>
            </div>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default AddAddress
