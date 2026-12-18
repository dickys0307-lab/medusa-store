import { HttpTypes } from "@medusajs/types"

export type AddressMetadata = Record<string, string>

/** Reads a trimmed, non-empty string value from a FormData instance. */
export const readAddressField = (
  formData: FormData,
  key: string
): string | undefined => {
  const value = formData.get(key)
  if (typeof value !== "string") {
    return undefined
  }

  const normalized = value.trim()
  return normalized.length > 0 ? normalized : undefined
}

export const normalizePhoneNumber = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  const compact = trimmed.replace(/[\s().-]/g, "")

  if (/^\+[0-9]+$/.test(compact)) {
    return compact
  }

  if (/^0\d+$/.test(compact)) {
    return `+62${compact.slice(1)}`
  }

  if (/^62\d+$/.test(compact)) {
    return `+${compact}`
  }

  if (/^8\d+$/.test(compact)) {
    return `+62${compact}`
  }

  return trimmed
}

/**
 * Builds the RajaOngkir metadata payload from an address form. The optional
 * prefix lets the checkout form (`shipping_address.`) and the account forms
 * share the exact same key mapping, keeping ongkir calculations accurate.
 */
export const buildAddressMetadata = (
  formData: FormData,
  prefix = ""
): AddressMetadata => {
  const metadata: AddressMetadata = {}

  const provinceId = readAddressField(formData, `${prefix}province_id`)
  const cityId = readAddressField(formData, `${prefix}city_id`)
  const districtId = readAddressField(formData, `${prefix}district_id`)
  const district = readAddressField(formData, `${prefix}district`)
  const label = readAddressField(formData, `${prefix}address_name`)

  if (provinceId) metadata.rajaongkir_province_id = provinceId
  if (cityId) metadata.rajaongkir_city_id = cityId
  if (districtId) metadata.rajaongkir_district_id = districtId
  if (district) {
    metadata.district = district
    metadata.district_name = district
  }
  if (label && !prefix) metadata.label = label

  return metadata
}

const RAJAONGKIR_METADATA_KEYS = [
  "rajaongkir_province_id",
  "rajaongkir_city_id",
  "rajaongkir_district_id",
  "rajaongkir_destination_id",
  "destination_id",
  "district",
  "district_name",
] as const

/** Copies only the RajaOngkir-relevant keys from a saved address' metadata. */
export const rajaongkirMetadataFromAddress = (
  address: Pick<HttpTypes.StoreCustomerAddress, "metadata">
): AddressMetadata => {
  const source = (address?.metadata ?? {}) as Record<string, unknown>
  const metadata: AddressMetadata = {}

  for (const key of RAJAONGKIR_METADATA_KEYS) {
    const value = source[key]
    if (typeof value === "string" && value.trim().length > 0) {
      metadata[key] = value.trim()
    } else if (typeof value === "number" && Number.isFinite(value)) {
      metadata[key] = String(value)
    }
  }

  return metadata
}

/**
 * Picks the saved address that should auto-fill checkout for a signed-in
 * customer. Prefers the address flagged as the default shipping address, then
 * falls back to the first saved address so an account with addresses but no
 * explicit default still fills the form. Addresses that belong to the active
 * region are preferred so a saved address from another country never silently
 * overrides the cart's shipping region.
 */
export const resolveDefaultCustomerAddress = (
  addresses: HttpTypes.StoreCustomerAddress[] | null | undefined,
  regionCountryCodes?: Array<string | null | undefined>
): HttpTypes.StoreCustomerAddress | undefined => {
  if (!addresses || addresses.length === 0) {
    return undefined
  }

  const codes = (regionCountryCodes ?? []).filter(
    (code): code is string => typeof code === "string" && code.length > 0
  )

  const inRegion =
    codes.length > 0
      ? addresses.filter(
          (address) =>
            !!address.country_code && codes.includes(address.country_code)
        )
      : []

  const pool = inRegion.length > 0 ? inRegion : addresses

  return pool.find((address) => address.is_default_shipping) ?? pool[0]
}
