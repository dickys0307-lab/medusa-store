import type {
  CalculateShippingOptionPriceDTO,
  CalculatedShippingOptionPrice,
  FulfillmentOption,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types"
import {
  AbstractFulfillmentProviderService,
  MedusaError,
} from "@medusajs/framework/utils"

interface StoredQuote {
  courier: string
  courierName: string
  service: string
  serviceDescription: string
  etd: string
  price: number
  note: string
  origin: string
  destination: string
  weight: number
}

const asText = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value).trim() : ""

const normalizeQuote = (data: unknown): StoredQuote | null => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null
  }

  const value = data as Record<string, unknown>
  const price = Number(value.price)

  if (!Number.isFinite(price) || price < 0) {
    return null
  }

  const courier = asText(value.courier)
  const service = asText(value.service)
  if (!courier || !service) {
    return null
  }

  return {
    courier,
    courierName: asText(value.courierName) || courier.toUpperCase(),
    service,
    serviceDescription: asText(value.serviceDescription),
    etd: asText(value.etd),
    price,
    note: asText(value.note),
    origin: asText(value.origin),
    destination: asText(value.destination),
    weight: Number.isFinite(Number(value.weight)) ? Number(value.weight) : 0,
  }
}

class RajaongkirFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "rajaongkir"

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [
      {
        id: "rajaongkir",
        name: "RajaOngkir",
      },
    ]
  }

  async validateOption(): Promise<boolean> {
    return true
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  async validateFulfillmentData(
    _optionData: Record<string, unknown>,
    data: Record<string, unknown>,
    _context: ValidateFulfillmentDataContext
  ): Promise<Record<string, unknown>> {
    const quote = normalizeQuote(data)
    if (!quote) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Pilihan kurir RajaOngkir tidak valid. Silakan pilih ulang metode pengiriman."
      )
    }

    return quote as unknown as Record<string, unknown>
  }

  async calculatePrice(
    _optionData: CalculateShippingOptionPriceDTO["optionData"],
    data: CalculateShippingOptionPriceDTO["data"],
    _context: CalculateShippingOptionPriceDTO["context"]
  ): Promise<CalculatedShippingOptionPrice> {
    const quote = normalizeQuote(data)

    return {
      calculated_amount: quote?.price ?? 0,
      is_calculated_price_tax_inclusive: false,
    }
  }

  async createFulfillment(data: Record<string, unknown>) {
    return {
      data: normalizeQuote(data) ?? {},
      labels: [],
    }
  }

  async cancelFulfillment() {
    return {}
  }
}

export default RajaongkirFulfillmentService
