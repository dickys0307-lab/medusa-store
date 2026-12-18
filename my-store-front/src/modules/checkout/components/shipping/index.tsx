"use client"

import { Radio, RadioGroup } from "@headlessui/react"
import { setShippingMethod } from "@lib/data/cart"
import {
  getRajaOngkirShippingOptions,
  RajaOngkirQuote,
} from "@lib/data/rajaongkir"
import { BRAND_ACTION_BUTTON } from "@lib/brand"
import { format } from "@lib/i18n"
import { useTranslations } from "@lib/context/locale-context"
import { convertToLocale } from "@lib/util/money"
import { Loader } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Button, clx, Text } from "@medusajs/ui"
import CheckoutStep from "@modules/checkout/components/checkout-step"
import ErrorMessage from "@modules/checkout/components/error-message"
import MedusaRadio from "@modules/common/components/radio"
import FastDelivery from "@modules/common/icons/fast-delivery"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"

type ShippingProps = {
  cart: HttpTypes.StoreCart
  availableShippingMethods: HttpTypes.StoreCartShippingOption[] | null
}

const quoteKey = (quote: { courier: string; service: string }) =>
  `${quote.courier}:${quote.service}`

const asText = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value).trim() : ""

const asNumericId = (value: unknown): string | null => {
  const normalized = asText(value)
  return /^\d{1,10}$/.test(normalized) ? normalized : null
}

const firstNumericId = (
  metadata: Record<string, unknown> | null | undefined,
  keys: string[]
): string | null => {
  if (!metadata) {
    return null
  }

  for (const key of keys) {
    const id = asNumericId(metadata[key])
    if (id) {
      return id
    }
  }

  return null
}

const Shipping: React.FC<ShippingProps> = ({
  cart,
  availableShippingMethods,
}) => {
  const t = useTranslations()
  const [quotes, setQuotes] = useState<RajaOngkirQuote[]>([])
  const [meta, setMeta] = useState<{
    origin: string
    destination: string
    weight: number
  } | null>(null)
  const [isLoadingQuotes, setIsLoadingQuotes] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    const data = cart.shipping_methods?.at(-1)?.data as
      | Record<string, unknown>
      | null
      | undefined

    if (!data?.courier || !data?.service) {
      return null
    }

    return quoteKey({
      courier: asText(data.courier),
      service: asText(data.service),
    })
  })
  const [hasShippingMethod, setHasShippingMethod] = useState(
    (cart.shipping_methods?.length ?? 0) > 0
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "delivery"

  const addressMetadata = (
    cart.shipping_address as unknown as { metadata?: Record<string, unknown> | null }
  )?.metadata

  const city = cart.shipping_address?.city ?? null
  const province = cart.shipping_address?.province ?? null
  const postalCode = cart.shipping_address?.postal_code ?? null
  const district =
    asText(addressMetadata?.district ?? addressMetadata?.district_name) || null
  const destinationId = firstNumericId(addressMetadata, [
    "destination_id",
    "rajaongkir_destination_id",
  ])
  const destinationCityId = firstNumericId(addressMetadata, [
    "rajaongkir_city_id",
    "city_id",
    "destination_city_id",
  ])
  const destinationDistrictId = firstNumericId(addressMetadata, [
    "rajaongkir_district_id",
    "district_id",
    "destination_district_id",
  ])

  const shippingOption = useMemo(
    () =>
      availableShippingMethods?.find(
        (option) =>
          option.price_type === "calculated" &&
          option.provider_id?.toLowerCase().includes("rajaongkir")
      ) ?? null,
    [availableShippingMethods]
  )

  useEffect(() => {
    setHasShippingMethod((cart.shipping_methods?.length ?? 0) > 0)
  }, [cart.shipping_methods?.length])

  useEffect(() => {
    if (!isOpen || !shippingOption || (!city && !postalCode)) {
      return
    }

    let cancelled = false
    setIsLoadingQuotes(true)
    setError(null)
    setQuotes([])
    setMeta(null)

    getRajaOngkirShippingOptions({
      cartId: cart.id,
      destinationId,
      destinationCityId,
      destinationDistrictId,
      city,
      province,
      postalCode,
      district,
    })
      .then((response) => {
        if (cancelled) {
          return
        }

        const nextQuotes = response.shipping_options ?? []
        setQuotes(nextQuotes)
        setMeta({
          origin: response.meta.origin,
          destination: response.meta.destination,
          weight: response.meta.weight,
        })

        const errorMessages = (response.errors ?? []).map(
          (item) => `${item.courier.toUpperCase()}: ${item.message}`
        )

        if (!nextQuotes.length) {
          setError(
            errorMessages.join(" · ") ||
              t.checkout.noDeliveryService
          )
        } else if (errorMessages.length) {
          setError(
            format(t.checkout.someCouriersFailed, {
              errors: errorMessages.join(" · "),
            })
          )
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message)
          setQuotes([])
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingQuotes(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    isOpen,
    shippingOption?.id,
    cart.id,
    destinationId,
    destinationCityId,
    destinationDistrictId,
    city,
    province,
    postalCode,
    district,
  ])

  useEffect(() => {
    setError(null)
  }, [isOpen])

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleSubmit = () => {
    if (!hasShippingMethod || !selectedKey) {
      setError(t.checkout.selectDeliveryMethodError)
      return
    }

    router.push(pathname + "?step=payment", { scroll: false })
  }

  const handleSelect = async (quote: RajaOngkirQuote) => {
    if (!shippingOption) {
      return
    }

    const key = quoteKey(quote)
    const previousKey = selectedKey
    setError(null)
    setSelectedKey(key)
    setIsLoading(true)

    try {
      await setShippingMethod({
        cartId: cart.id,
        shippingMethodId: shippingOption.id,
        data: {
          ...quote,
          ...(meta ?? {}),
        },
      })
      setHasShippingMethod(true)
      router.refresh()
    } catch (err) {
      setSelectedKey(previousKey)
      setHasShippingMethod((cart.shipping_methods?.length ?? 0) > 0)
      setError(err instanceof Error ? err.message : t.checkout.saveShippingError)
    } finally {
      setIsLoading(false)
    }
  }

  const latestMethod = cart.shipping_methods?.at(-1)
  const latestData = latestMethod?.data as Record<string, unknown> | null | undefined
  const selectedLabel =
    asText(latestData?.courierName) || asText(latestData?.courier).toUpperCase()
  const selectedService = asText(latestData?.service)

  const summary = (
    <div className="text-sm">
      {latestMethod ? (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FDF3DE] text-[#8A6414]">
              <FastDelivery size={18} aria-hidden />
            </span>
            <div>
              <Text className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
                {t.checkout.deliveryMethod}
              </Text>
              <Text className="text-sm font-medium text-[#0F3B59]">
                {[selectedLabel, selectedService].filter(Boolean).join(" - ") ||
                  latestMethod.name}
              </Text>
            </div>
          </div>
          <Text className="rounded-full bg-[#EAF1F7] px-3 py-1 text-sm font-semibold text-[#0F3B59]">
            {convertToLocale({
              amount: latestMethod.amount ?? 0,
              currency_code: cart.currency_code,
            })}
          </Text>
        </div>
      ) : (
        <Text className="text-sm text-[#5B7080]">
          {t.checkout.selectDeliveryFirst}
        </Text>
      )}
    </div>
  )

  const showEmptyState = !isLoadingQuotes && !quotes.length

  return (
    <CheckoutStep
      step={2}
      title={t.checkout.delivery}
      isOpen={isOpen}
      isCompleted={(cart.shipping_methods?.length ?? 0) > 0}
      onEdit={
        cart?.shipping_address && cart?.billing_address && cart?.email
          ? handleEdit
          : undefined
      }
      summary={summary}
      data-testid="checkout-delivery-step"
    >
      <div className="mb-4 flex flex-col">
        <span className="flex items-center gap-2 text-sm font-semibold text-[#0F3B59]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
          {t.checkout.shippingMethod}
        </span>
        <span className="mt-1 text-sm text-[#5B7080]">
          {t.checkout.shippingRateNote}
        </span>
      </div>

      {!city && !postalCode ? (
        <div className="rounded-xl border border-dashed border-[#DBA12C] bg-[#FDF8EC] px-4 py-5 text-sm text-[#7A5B12]">
          {t.checkout.completeAddressFirst}
        </div>
      ) : !shippingOption ? (
        <div className="rounded-xl border border-dashed border-[#DBA12C] bg-[#FDF8EC] px-4 py-5 text-sm text-[#7A5B12]">
          {t.checkout.shippingOptionMissing}
        </div>
      ) : null}

      <div data-testid="delivery-options-container">
        <div className="flex flex-col gap-2 pb-6 pt-2">
          {isLoadingQuotes ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-4 py-5 text-sm text-[#5B7080]">
              <Loader />
              {t.checkout.lookingUpRates}
            </div>
          ) : null}

          {showEmptyState && (city || postalCode) && shippingOption ? (
            <div className="rounded-xl border border-dashed border-[#DBA12C] bg-[#FDF8EC] px-4 py-5 text-sm text-[#7A5B12]">
              {error
                ? format(t.checkout.ratesErrorPrefix, { error })
                : t.checkout.noRatesAvailable}
            </div>
          ) : null}

          <RadioGroup
            value={selectedKey}
            onChange={(key) => {
              if (!key) {
                return
              }

              const quote = quotes.find((candidate) => quoteKey(candidate) === key)
              if (quote) {
                handleSelect(quote)
              }
            }}
          >
            {quotes.map((quote) => {
              const key = quoteKey(quote)
              const isSelected = key === selectedKey

              return (
                <Radio
                  key={key}
                  value={key}
                  disabled={isLoading}
                  data-testid="delivery-option-radio"
                  className={clx(
                    "group flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-4 text-sm transition-all duration-200",
                    isSelected
                      ? "border-[#0F3B59] bg-[#F8FBFF] ring-1 ring-[#0F3B59] shadow-[0_14px_30px_-26px_rgba(15,59,89,0.5)]"
                      : "border-[#E2E8F0] bg-white hover:border-[#0F3B59]/40 hover:shadow-[0_14px_30px_-30px_rgba(15,59,89,0.4)]",
                    isLoading && "cursor-wait opacity-70"
                  )}
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-x-3">
                      <MedusaRadio checked={isSelected} />
                      <span className="font-medium text-[#0F3B59]">
                        {quote.courierName.toUpperCase()} - {quote.service}
                      </span>
                    </div>
                    <span className="pl-7 text-xs text-[#5B7080]">
                      {quote.serviceDescription}
                      {quote.etd ? ` · ${format(t.checkout.estimated, { etd: quote.etd })}` : ""}
                    </span>
                  </div>
                  <span className="font-semibold text-[#0F3B59]">
                    {convertToLocale({
                      amount: quote.price,
                      currency_code: cart.currency_code,
                    })}
                  </span>
                </Radio>
              )
            })}
          </RadioGroup>
        </div>
      </div>

      <div>
        <ErrorMessage
          error={showEmptyState ? null : error}
          data-testid="delivery-option-error-message"
        />
        <div className="flex flex-col gap-3 small:flex-row small:items-center small:justify-between">
          <p className="text-xs text-[#5B7080]">
            {meta
              ? format(t.checkout.originDestWeight, {
                  origin: meta.origin,
                  destination: meta.destination,
                  weight: meta.weight,
                })
              : t.checkout.deliveryCostNote}
          </p>
          <Button
            size="large"
            className={BRAND_ACTION_BUTTON}
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={!hasShippingMethod || !selectedKey || isLoading}
            data-testid="submit-delivery-option-button"
          >
            {t.checkout.continueToPayment}
            <span aria-hidden className="ml-2">
              &#8594;
            </span>
          </Button>
        </div>
      </div>
    </CheckoutStep>
  )
}

export default Shipping
