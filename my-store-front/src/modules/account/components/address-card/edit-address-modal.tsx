"use client"

import React, { useEffect, useState, useActionState, useTransition } from "react"
import { PencilSquare as Edit, Trash, Star } from "@medusajs/icons"
import { Button, Heading, Text, clx } from "@medusajs/ui"

import { useTranslations } from "@lib/context/locale-context"
import useToggleState from "@lib/hooks/use-toggle-state"
import CountrySelect from "@modules/checkout/components/country-select"
import Input from "@modules/common/components/input"
import RegionSelect from "@modules/common/components/region-select"
import Modal from "@modules/common/components/modal"
import Spinner from "@modules/common/icons/spinner"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { HttpTypes } from "@medusajs/types"
import {
  deleteCustomerAddress,
  setDefaultCustomerAddress,
  updateCustomerAddress,
} from "@lib/data/customer"

type EditAddressProps = {
  region: HttpTypes.StoreRegion
  address: HttpTypes.StoreCustomerAddress
  isActive?: boolean
}

const EditAddress: React.FC<EditAddressProps> = ({
  region,
  address,
  isActive = false,
}) => {
  const t = useTranslations()
  const [removing, setRemoving] = useState(false)
  const [successState, setSuccessState] = useState(false)
  const [isSettingDefault, startSetDefault] = useTransition()
  const { state, open, close: closeModal } = useToggleState(false)

  const [formState, formAction] = useActionState(updateCustomerAddress, {
    success: false,
    error: null,
    addressId: address.id,
  })

  const metadata = (address.metadata ?? {}) as Record<string, unknown>
  const metadataString = (key: string): string | undefined => {
    const value = metadata[key]
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim()
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value)
    }
    return undefined
  }

  const close = () => {
    setSuccessState(false)
    closeModal()
  }

  const makeDefault = () => {
    startSetDefault(async () => {
      await setDefaultCustomerAddress(address.id)
    })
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

  const removeAddress = async () => {
    setRemoving(true)
    await deleteCustomerAddress(address.id)
    setRemoving(false)
  }

  return (
    <>
      <div
        className={clx(
          "flex h-full min-h-[220px] w-full flex-col justify-between rounded-[22px] border bg-white p-6 transition-all duration-300 hover:shadow-[0_18px_40px_-34px_rgba(15,59,89,0.5)]",
          {
            "border-[#0F3B59]": isActive,
            "border-[#E2E8F0]": !isActive,
          }
        )}
        data-testid="address-container"
      >
        <div className="flex flex-col">
          <div className="mb-3 flex items-start justify-between gap-3">
            <Heading
              className="text-left text-lg font-semibold text-[#0F3B59]"
              data-testid="address-name"
            >
              {address.first_name} {address.last_name}
            </Heading>
            {address.is_default_shipping && (
              <span className="brand-badge-gold shrink-0">
                {t.checkout.pickerDefault}
              </span>
            )}
          </div>
          <Text className="mt-2 flex flex-col text-left text-sm leading-6 text-[#5B7080]">
            <span data-testid="address-address">{address.address_1}</span>
            <span data-testid="address-postal-city">
              {address.postal_code}, {address.city}
            </span>
            <span data-testid="address-province-country">
              {address.province && `${address.province}, `}
              {address.country_code?.toUpperCase()}
            </span>
          </Text>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#E2E8F0] pt-4">
          <button
            className="flex items-center gap-x-2 rounded-circle border border-[#0F3B59]/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            onClick={open}
            data-testid="address-edit-button"
          >
            <Edit />
            {t.common.edit}
          </button>
          {!address.is_default_shipping && (
            <button
              className="flex items-center gap-x-2 rounded-circle px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A6414] transition-colors hover:bg-[#FDF3DE] disabled:cursor-not-allowed disabled:opacity-60"
              onClick={makeDefault}
              disabled={isSettingDefault}
              data-testid="address-set-default-button"
            >
              {isSettingDefault ? <Spinner /> : <Star />}
              {t.account.setAsPrimary}
            </button>
          )}
          <button
            className="flex items-center gap-x-2 rounded-circle px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A6414] transition-colors hover:bg-[#FDF3DE] disabled:cursor-not-allowed disabled:opacity-60"
            onClick={removeAddress}
            disabled={removing}
            data-testid="address-delete-button"
          >
            {removing ? <Spinner /> : <Trash />}
            {t.common.remove}
          </button>
        </div>
      </div>

      <Modal isOpen={state} close={close} data-testid="edit-address-modal">
        <Modal.Title>
          <Heading className="mb-2">{t.checkout.editAddress}</Heading>
        </Modal.Title>
        <form action={formAction}>
          <input type="hidden" name="addressId" value={address.id} />
          <Modal.Body>
            <div className="grid grid-cols-1 gap-y-2">
              <div className="grid grid-cols-2 gap-x-2">
                <Input
                  label={t.account.firstName}
                  name="first_name"
                  required
                  autoComplete="given-name"
                  defaultValue={address.first_name || undefined}
                  data-testid="first-name-input"
                />
                <Input
                  label={t.account.lastName}
                  name="last_name"
                  required
                  autoComplete="family-name"
                  defaultValue={address.last_name || undefined}
                  data-testid="last-name-input"
                />
              </div>
              <Input
                label={t.checkout.pickerAddressNameLabel}
                name="address_name"
                autoComplete="off"
                defaultValue={address.address_name || undefined}
                data-testid="address-name-input"
              />
              <Input
                label={t.checkout.address}
                name="address_1"
                required
                autoComplete="address-line1"
                defaultValue={address.address_1 || undefined}
                data-testid="address-1-input"
              />
              <RegionSelect
                initialProvince={address.province}
                initialCity={address.city}
                initialDistrict={metadataString("district") ?? metadataString("district_name")}
                initialPostalCode={address.postal_code}
                initialProvinceId={metadataString("rajaongkir_province_id")}
                initialCityId={
                  metadataString("rajaongkir_city_id") ??
                  metadataString("city_id") ??
                  metadataString("destination_city_id")
                }
                initialDistrictId={
                  metadataString("rajaongkir_district_id") ??
                  metadataString("district_id") ??
                  metadataString("destination_district_id")
                }
              />
              <CountrySelect
                name="country_code"
                region={region}
                required
                autoComplete="country"
                defaultValue={address.country_code || undefined}
                data-testid="country-select"
              />
              <Input
                label={t.account.phone}
                name="phone"
                autoComplete="phone"
                defaultValue={address.phone || undefined}
                data-testid="phone-input"
              />
            </div>
            {formState.error && (
              <div className="text-rose-500 text-small-regular py-2">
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
              <SubmitButton data-testid="save-button">
                {t.common.save}
              </SubmitButton>
            </div>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default EditAddress
