"use client"

import { Table, Text, clx } from "@medusajs/ui"
import { updateLineItem } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import { useTranslations } from "@lib/context/locale-context"
import { useCallback, useEffect, useState, useTransition } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
}

const MAX_QTY_FALLBACK = 10

const Item = ({ item, type = "full", currencyCode }: ItemProps) => {
  const t = useTranslations()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  // Optimistic quantity so the +/- buttons feel instant (sat-set).
  const [quantity, setQuantity] = useState(item.quantity)

  // Keep local state in sync when the server sends a fresh value.
  useEffect(() => {
    setQuantity(item.quantity)
  }, [item.quantity])

  const maxQuantity =
    item.variant?.manage_inventory && item.variant?.inventory_quantity != null
      ? item.variant.inventory_quantity
      : MAX_QTY_FALLBACK

  const changeQuantity = useCallback(
    (next: number) => {
      const clamped = Math.max(1, Math.min(next, maxQuantity))
      if (clamped === quantity) {
        return
      }

      setError(null)
      setQuantity(clamped) // optimistic update

      startTransition(async () => {
        await updateLineItem({ lineId: item.id, quantity: clamped }).catch(
          (err) => {
            setError(err.message)
            setQuantity(item.quantity) // rollback on failure
          }
        )
      })
    },
    [item.id, item.quantity, maxQuantity, quantity]
  )

  if (type === "preview") {
    return (
      <Table.Row className="w-full" data-testid="product-row">
        <Table.Cell className="!pl-0 p-4 w-24">
          <LocalizedClientLink
            href={`/products/${item.product_handle}`}
            className="flex w-16"
          >
            <Thumbnail
              thumbnail={item.thumbnail}
              images={item.variant?.product?.images}
              size="square"
            />
          </LocalizedClientLink>
        </Table.Cell>

        <Table.Cell className="text-left">
          <Text
            className="txt-medium-plus text-[#0F3B59]"
            data-testid="product-title"
          >
            {item.product_title}
          </Text>
          <LineItemOptions
            variant={item.variant}
            data-testid="product-variant"
          />
        </Table.Cell>

        <Table.Cell className="!pr-0">
          <span className="flex h-full flex-col items-end justify-center">
            <span className="flex gap-x-1">
              <Text className="text-[#5B7080]">{item.quantity}x </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
            <LineItemPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </span>
        </Table.Cell>
      </Table.Row>
    )
  }

  return (
    <div
      className="group relative flex gap-4 px-5 py-5 transition-colors duration-300 hover:bg-[#FBFDFE] sm:px-6"
      data-testid="product-row"
    >
      <span
        aria-hidden
        className="absolute inset-y-4 left-0 w-0.5 rounded-full bg-[#DBA12C] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <LocalizedClientLink
        href={`/products/${item.product_handle}`}
        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F7FAFC] transition-all duration-300 group-hover:border-[#DBA12C]/50 group-hover:shadow-[0_14px_30px_-24px_rgba(15,59,89,0.6)] sm:h-24 sm:w-24"
      >
        <Thumbnail
          thumbnail={item.thumbnail}
          images={item.variant?.product?.images}
          size="square"
          className="h-full w-full"
        />
      </LocalizedClientLink>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <LocalizedClientLink
              href={`/products/${item.product_handle}`}
              className="block truncate text-sm font-semibold text-[#0F3B59] transition-colors duration-200 hover:text-[#0B2E45] sm:text-base"
              data-testid="product-title"
            >
              {item.product_title}
            </LocalizedClientLink>
            <LineItemOptions
              variant={item.variant}
              data-testid="product-variant"
            />
          </div>
          <div className="shrink-0 text-right">
            <LineItemPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={clx(
                "inline-flex h-10 items-center overflow-hidden rounded-full border border-[#E2E8F0] bg-white shadow-[0_10px_24px_-20px_rgba(15,59,89,0.55)] transition-all duration-200",
                { "opacity-60": isPending }
              )}
            >
              <button
                type="button"
                aria-label={t.cart.decreaseQuantity}
                onClick={() => changeQuantity(quantity - 1)}
                disabled={isPending || quantity <= 1}
                data-testid="product-decrease-button"
                className="flex h-full w-10 items-center justify-center text-lg font-medium text-[#0F3B59] transition-all duration-200 hover:bg-[#0F3B59] hover:text-white disabled:cursor-not-allowed disabled:bg-transparent disabled:text-[#A9B8C3]"
              >
                &minus;
              </button>
              <span
                className="flex h-full min-w-[2.5rem] items-center justify-center border-x border-[#E2E8F0] px-2 text-sm font-semibold tabular-nums text-[#0F3B59]"
                data-testid="product-quantity"
                aria-live="polite"
              >
                {quantity}
              </span>
              <button
                type="button"
                aria-label={t.cart.increaseQuantity}
                onClick={() => changeQuantity(quantity + 1)}
                disabled={isPending || quantity >= maxQuantity}
                data-testid="product-increase-button"
                className="flex h-full w-10 items-center justify-center text-lg font-medium text-[#0F3B59] transition-all duration-200 hover:bg-[#0F3B59] hover:text-white disabled:cursor-not-allowed disabled:bg-transparent disabled:text-[#A9B8C3]"
              >
                +
              </button>
            </div>
            <DeleteButton id={item.id} data-testid="product-delete-button">
              {t.cart.remove}
            </DeleteButton>
          </div>

          <div className="hidden text-right sm:block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8AA0AE]">
              {t.cart.unitPrice}
            </span>
            <LineItemUnitPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </div>
        </div>

        <ErrorMessage error={error} data-testid="product-error-message" />
      </div>
    </div>
  )
}

export default Item
