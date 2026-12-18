import { HttpTypes } from "@medusajs/types"
import { resolveDefaultCustomerAddress } from "@lib/util/address-metadata"
import { useTranslations } from "@lib/context/locale-context"
import Checkbox from "@modules/common/components/checkbox"
import Input from "@modules/common/components/input"
import RegionSelect from "@modules/common/components/region-select"
import React, { useEffect, useMemo, useRef, useState } from "react"
import AddressPicker from "../address-picker"
import CountrySelect from "../country-select"

const metadataString = (
  metadata: Record<string, unknown> | null | undefined,
  key: string
): string | undefined => {
  const value = metadata?.[key]
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim()
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value)
  }
  return undefined
}

type SeedAddress = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  postal_code?: string | null
  city?: string | null
  country_code?: string | null
  province?: string | null
  phone?: string | null
}

/** Maps a cart/customer address onto the flat form-field keys used by the form. */
const buildAddressFields = (address?: SeedAddress | null) => ({
  "shipping_address.first_name": address?.first_name || "",
  "shipping_address.last_name": address?.last_name || "",
  "shipping_address.address_1": address?.address_1 || "",
  "shipping_address.postal_code": address?.postal_code || "",
  "shipping_address.city": address?.city || "",
  "shipping_address.country_code": address?.country_code || "",
  "shipping_address.province": address?.province || "",
  "shipping_address.phone": address?.phone || "",
})

const ShippingAddress = ({
  customer,
  cart,
  checked,
  onChange,
}: {
  customer: HttpTypes.StoreCustomer | null
  cart: HttpTypes.StoreCart | null
  checked: boolean
  onChange: () => void
}) => {
  const t = useTranslations()
  const countriesInRegion = useMemo(
    () => cart?.region?.countries?.map((c) => c.iso_2),
    [cart?.region]
  )

  // The customer's default saved address seeds the form when the cart has not
  // captured a shipping address yet, so checkout never opens blank for someone
  // who already configured an address in their account.
  const preferredAddress = useMemo(
    () => resolveDefaultCustomerAddress(customer?.addresses, countriesInRegion),
    [customer?.addresses, countriesInRegion]
  )

  // Prefer a meaningful address already captured on the cart; when the cart has
  // none (or only a blank placeholder) fall back to the customer's default saved
  // address so checkout never opens empty.
  const cartAddress = cart?.shipping_address
  const cartAddressUsable = Boolean(
    cartAddress &&
      (cartAddress.first_name || cartAddress.address_1 || cartAddress.postal_code)
  )
  const sourceAddress = cartAddressUsable
    ? cartAddress
    : preferredAddress ?? cartAddress ?? null

  const seedEmail = cart?.email || customer?.email || ""

  const [formData, setFormData] = useState<Record<string, any>>(() => ({
    ...buildAddressFields(sourceAddress),
    email: seedEmail,
  }))

  // check if customer has saved addresses that are in the current region
  const addressesInRegion = useMemo(
    () =>
      customer?.addresses.filter(
        (a) => a.country_code && countriesInRegion?.includes(a.country_code)
      ),
    [customer?.addresses, countriesInRegion]
  )

  // Once the shopper types/selects anything, later server data must never
  // overwrite their manual choice.
  const touched = useRef(false)

  // Seed any still-empty field from the default address + account email when the
  // server data resolves after first paint. Only fills blanks, so it can never
  // clobber a manual edit (and never loops).
  useEffect(() => {
    if (touched.current) {
      return
    }

    setFormData((prev: Record<string, any>) => {
      const next = { ...prev }
      let changed = false

      if (sourceAddress) {
        const fields = buildAddressFields(sourceAddress)
        for (const [key, value] of Object.entries(fields)) {
          if (!next[key] && value) {
            next[key] = value
            changed = true
          }
        }
      }

      if (!next.email && seedEmail) {
        next.email = seedEmail
        changed = true
      }

      return changed ? next : prev
    })
  }, [sourceAddress, seedEmail])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >
  ) => {
    touched.current = true
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }))
  }

  const sourceMetadata = sourceAddress?.metadata

  return (
    <>
      {customer && (addressesInRegion?.length || 0) > 0 && (
        <div className="mb-6">
          <AddressPicker cart={cart} customer={customer} />
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
        <Input
          label={t.checkout.firstName}
          name="shipping_address.first_name"
          autoComplete="given-name"
          value={formData["shipping_address.first_name"]}
          onChange={handleChange}
          required
          data-testid="shipping-first-name-input"
        />
        <Input
          label={t.checkout.lastName}
          name="shipping_address.last_name"
          autoComplete="family-name"
          value={formData["shipping_address.last_name"]}
          onChange={handleChange}
          required
          data-testid="shipping-last-name-input"
        />
        <div className="small:col-span-2">
          <Input
            label={t.checkout.address}
            name="shipping_address.address_1"
            autoComplete="address-line1"
            value={formData["shipping_address.address_1"]}
            onChange={handleChange}
            required
            data-testid="shipping-address-input"
          />
        </div>
      </div>
      <div className="mt-4">
        <RegionSelect
          prefix="shipping_address."
          initialProvince={sourceAddress?.province}
          initialCity={sourceAddress?.city}
          initialDistrict={
            metadataString(sourceMetadata, "district") ??
            metadataString(sourceMetadata, "district_name")
          }
          initialPostalCode={sourceAddress?.postal_code}
          initialProvinceId={metadataString(sourceMetadata, "rajaongkir_province_id")}
          initialCityId={
            metadataString(sourceMetadata, "rajaongkir_city_id") ??
            metadataString(sourceMetadata, "city_id") ??
            metadataString(sourceMetadata, "destination_city_id")
          }
          initialDistrictId={
            metadataString(sourceMetadata, "rajaongkir_district_id") ??
            metadataString(sourceMetadata, "district_id") ??
            metadataString(sourceMetadata, "destination_district_id")
          }
        />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 small:grid-cols-2">
        <CountrySelect
          name="shipping_address.country_code"
          autoComplete="country"
          region={cart?.region}
          value={formData["shipping_address.country_code"]}
          onChange={handleChange}
          required
          data-testid="shipping-country-select"
        />
      </div>
      <div className="my-8">
        <Checkbox
          label={t.checkout.billingSameAsShipping}
          name="same_as_billing"
          checked={checked}
          onChange={onChange}
          data-testid="billing-address-checkbox"
        />
      </div>
      <div className="mb-4 grid grid-cols-1 gap-4 small:grid-cols-2">
        <Input
          label={t.checkout.email}
          name="email"
          type="email"
          title={t.checkout.emailInvalid}
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          required
          data-testid="shipping-email-input"
        />
        <Input
          label={t.checkout.phone}
          name="shipping_address.phone"
          autoComplete="tel"
          value={formData["shipping_address.phone"]}
          onChange={handleChange}
          data-testid="shipping-phone-input"
        />
      </div>
    </>
  )
}

export default ShippingAddress
