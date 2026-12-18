"use client"

import { Heading, Input, Label, Text } from "@medusajs/ui"
import React from "react"

import { BRAND_SECONDARY_BUTTON } from "@lib/brand"
import { applyPromotions } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { useTranslations } from "@lib/context/locale-context"
import { HttpTypes } from "@medusajs/types"
import Trash from "@modules/common/icons/trash"
import ErrorMessage from "../error-message"
import { SubmitButton } from "../submit-button"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart & {
    promotions: HttpTypes.StorePromotion[]
  }
}

const DiscountCode: React.FC<DiscountCodeProps> = ({ cart }) => {
  const t = useTranslations()
  const [isOpen, setIsOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState("")

  const { promotions = [] } = cart
  const removePromotionCode = async (code: string) => {
    const validPromotions = promotions.filter(
      (promotion) => promotion.code !== code
    )

    await applyPromotions(
      validPromotions.filter((p) => p.code !== undefined).map((p) => p.code!)
    )
  }

  const addPromotionCode = async (formData: FormData) => {
    setErrorMessage("")

    const code = formData.get("code")
    if (!code) {
      return
    }
    const input = document.getElementById("promotion-input") as HTMLInputElement
    const codes = promotions
      .filter((p) => p.code !== undefined)
      .map((p) => p.code!)
    codes.push(code.toString())

    try {
      await applyPromotions(codes)
    } catch (e: any) {
      setErrorMessage(e.message)
    }

    if (input) {
      input.value = ""
    }
  }

  return (
    <div className="flex w-full flex-col bg-white">
      <div className="text-sm">
        <form action={(a) => addPromotionCode(a)} className="mb-2 w-full">
          <Label className="my-2 flex items-center gap-x-1">
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#0F3B59]/20 bg-white px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-all duration-300 hover:border-[#DBA12C] hover:bg-[#FDF3DE] hover:text-[#8A6414]"
              data-testid="add-discount-button"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
              {isOpen ? t.checkout.hidePromo : t.checkout.addPromo}
            </button>
          </Label>

          {isOpen && (
            <>
              <div className="mt-2 flex w-full gap-x-2">
                <Input
                  className="size-full !rounded-full !border-[#E2E8F0] focus:!border-[#DBA12C] focus:!ring-[#DBA12C]"
                  id="promotion-input"
                  name="code"
                  type="text"
                  placeholder={t.checkout.promoPlaceholder}
                  autoFocus={false}
                  data-testid="discount-input"
                />
                <SubmitButton
                  variant="secondary"
                  className={`!h-10 !rounded-full !px-5 !text-[10px] !font-semibold !uppercase !tracking-[0.12em] ${BRAND_SECONDARY_BUTTON}`}
                  data-testid="discount-apply-button"
                >
                  {t.checkout.applyCode}
                </SubmitButton>
              </div>

              <ErrorMessage
                error={errorMessage}
                data-testid="discount-error-message"
              />
            </>
          )}
        </form>

        {promotions.length > 0 && (
          <div className="flex w-full items-center">
            <div className="flex w-full flex-col">
              <Heading className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#5B7080]">
                {t.checkout.appliedPromos}
              </Heading>

              {promotions.map((promotion) => {
                return (
                  <div
                    key={promotion.id}
                    className="mb-2 flex w-full max-w-full items-center justify-between rounded-xl border border-[#DBA12C]/30 bg-[#FDF3DE] px-3 py-2"
                    data-testid="discount-row"
                  >
                    <Text className="flex w-4/5 items-center gap-x-1.5 pr-1 text-xs">
                      <span
                        className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8A6414]"
                        data-testid="discount-code"
                      >
                        {promotion.code}
                      </span>{" "}
                      <span className="text-[#8A6414]">
                        (
                        {promotion.application_method?.value !== undefined &&
                          promotion.application_method.currency_code !==
                            undefined && (
                            <>
                              {promotion.application_method.type ===
                              "percentage"
                                ? `${promotion.application_method.value}%`
                                : convertToLocale({
                                    amount: +promotion.application_method.value,
                                    currency_code:
                                      promotion.application_method
                                        .currency_code,
                                  })}
                            </>
                          )}
                        )
                      </span>
                    </Text>
                    {!promotion.is_automatic && (
                      <button
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[#8A6414] transition-colors duration-200 hover:bg-white hover:text-[#0F3B59]"
                        onClick={() => {
                          if (!promotion.code) {
                            return
                          }

                          removePromotionCode(promotion.code)
                        }}
                        data-testid="remove-discount-button"
                      >
                        <Trash size={14} />
                        <span className="sr-only">
                          {t.checkout.removeDiscountAria}
                        </span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default DiscountCode
