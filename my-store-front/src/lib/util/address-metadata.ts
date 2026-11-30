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
