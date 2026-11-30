"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"

export type RajaOngkirQuote = {
  courier: string
  courierName: string
  service: string
  serviceDescription: string
  etd: string
  price: number
  note: string
}

export type RajaOngkirQuoteError = {
  courier: string
  code: string
  message: string
}

export type RajaOngkirShippingOptionsResponse = {
  shipping_options: RajaOngkirQuote[]
  errors: RajaOngkirQuoteError[]
  meta: {
    cart_id: string
    origin: string
    destination: string
    destination_source?: string
    destination_type?: string
    weight: number
    couriers: string[]
    shippable_items: number
    estimated_weight_items: number
    currency_code: string
  }
}

export type RajaOngkirProvince = {
  province_id: string
  province: string
}

export type RajaOngkirCity = {
  city_id: string
  province_id: string
  province: string
  city_name: string
  type: string
  postal_code: string
}

export type RajaOngkirDistrict = {
  district_id: string
  city_id: string
  district_name: string
  postal_code: string
}

const clean = (value: string | null | undefined): string | undefined => {
  if (typeof value !== "string") {
    return undefined
  }

  const normalized = value.trim()
  return normalized.length > 0 ? normalized : undefined
}

export async function getRajaOngkirShippingOptions({
  cartId,
  destinationId,
  destinationCityId,
  destinationDistrictId,
  city,
  province,
  postalCode,
  district,
}: {
  cartId: string
  destinationId?: string | null
  destinationCityId?: string | null
  destinationDistrictId?: string | null
  city?: string | null
  province?: string | null
  postalCode?: string | null
  district?: string | null
}): Promise<RajaOngkirShippingOptionsResponse> {
  return sdk.client
    .fetch<RajaOngkirShippingOptionsResponse>(
      "/store/rajaongkir/shipping-options",
      {
        method: "POST",
        body: {
          cart_id: cartId,
          destination: clean(destinationId),
          destination_city_id: clean(destinationCityId),
          destination_district_id: clean(destinationDistrictId),
          destination_city: clean(city),
          destination_province: clean(province),
          destination_postal_code: clean(postalCode),
          destination_district: clean(district),
        },
        headers: { "content-type": "application/json" },
        cache: "no-store",
      }
    )
    .catch(medusaError)
}

export async function getRajaOngkirProvinces(): Promise<RajaOngkirProvince[]> {
  return sdk.client
    .fetch<{ provinces: RajaOngkirProvince[] }>("/store/rajaongkir/provinces", {
      method: "GET",
      cache: "no-store",
    })
    .then((response) => response.provinces ?? [])
    .catch(() => [])
}

export async function getRajaOngkirCities(
  provinceId?: string | null
): Promise<RajaOngkirCity[]> {
  const province = clean(provinceId)

  return sdk.client
    .fetch<{ cities: RajaOngkirCity[] }>("/store/rajaongkir/cities", {
      method: "GET",
      query: province ? { province } : undefined,
      cache: "no-store",
    })
    .then((response) => response.cities ?? [])
    .catch(() => [])
}

export async function getRajaOngkirDistricts(
  cityId: string | null | undefined
): Promise<RajaOngkirDistrict[]> {
  const city = clean(cityId)

  if (!city) {
    return []
  }

  return sdk.client
    .fetch<{ districts: RajaOngkirDistrict[] }>("/store/rajaongkir/districts", {
      method: "GET",
      query: { city },
      cache: "no-store",
    })
    .then((response) => response.districts ?? [])
    .catch(() => [])
}
