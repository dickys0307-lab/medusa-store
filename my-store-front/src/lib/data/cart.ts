"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import {
  buildAddressMetadata,
  normalizePhoneNumber,
  rajaongkirMetadataFromAddress,
  readAddressField,
} from "@lib/util/address-metadata"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { guardVoucherCodes } from "./membership"
import { getLocale } from "@lib/data/locale-actions"

/**
 * Revalidates the cart and fulfillment cache tags in a single pass.
 *
 * Reads the cache-id cookie twice per call in the original implementation; doing
 * both lookups concurrently keeps the mutation actions (add/update/delete line
 * item) as fast as possible since they run on every quantity change.
 */
async function revalidateCartCaches() {
  const [cartCacheTag, fulfillmentCacheTag] = await Promise.all([
    getCacheTag("carts"),
    getCacheTag("fulfillment"),
  ])

  if (cartCacheTag) {
    revalidateTag(cartCacheTag)
  }
  if (fulfillmentCacheTag) {
    revalidateTag(fulfillmentCacheTag)
  }
}

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_address.metadata, +shipping_methods.name, +shipping_methods.data, +shipping_methods.shipping_option_id"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  return cart
}

/**
 * Reconciles a cart that should belong to the signed-in customer but is not yet
 * linked to them — the state you land in right after logging in while a guest
 * cart is still in the cookie.
 *
 * The transfer is attempted silently. If it fails because the stored cart no
 * longer exists (stale/invalid cookie), that cookie is cleared so the storefront
 * restarts from a clean slate instead of showing an orange warning banner.
 */
export async function syncCartWithCustomer(): Promise<void> {
  const cartId = await getCartId()

  if (!cartId) {
    return
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    await sdk.store.cart.transferCart(cartId, {}, headers)

    const cartCacheTag = await getCacheTag("carts")
    if (cartCacheTag) {
      revalidateTag(cartCacheTag)
    }
    return
  } catch {
    // Transfer failed. Only drop the cookie when the cart really is gone — a
    // transient backend error must not discard a cart the shopper still owns.
    const stillExists = await retrieveCart(cartId, "id")
      .then((cart) => Boolean(cart))
      .catch(() => false)

    if (stillExists) {
      return
    }

    await removeCartId()

    const cartCacheTag = await getCacheTag("carts")
    if (cartCacheTag) {
      revalidateTag(cartCacheTag)
    }
  }
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await revalidateCartCaches()

      return cart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
      },
      {},
      headers
    )
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await revalidateCartCaches()

      return cart
    })
    .catch(medusaError)
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await revalidateCartCaches()

      return cart
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      await revalidateCartCaches()
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
  data,
}: {
  cartId: string
  shippingMethodId: string
  data?: Record<string, unknown>
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(
      cartId,
      { option_id: shippingMethodId, ...(data ? { data } : {}) },
      {},
      headers
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      if (cartCacheTag) {
        revalidateTag(cartCacheTag)
      }
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const paymentData: HttpTypes.StoreInitializePaymentSession = {
    ...data,
    data: {
      ...(data.data ?? {}),
      email: cart.email,
      phone:
        cart.shipping_address?.phone ?? cart.billing_address?.phone ?? null,
      shipping_address: cart.shipping_address
        ? {
            phone: cart.shipping_address.phone,
            email: cart.email,
            first_name: cart.shipping_address.first_name,
            last_name: cart.shipping_address.last_name,
          }
        : null,
      billing_address: cart.billing_address
        ? {
            phone: cart.billing_address.phone,
            email: cart.email,
            first_name: cart.billing_address.first_name,
            last_name: cart.billing_address.last_name,
          }
        : null,
    },
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, paymentData, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return resp
    })
    .catch(medusaError)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  // Honour the voucher access target: member-only codes need an active VIP
  // membership, general/both codes pass through untouched.
  const blockedReason = await guardVoucherCodes(codes)
  if (blockedReason) {
    throw new Error(blockedReason)
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function applyGiftCard(code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  codeToRemove: string,
  giftCards: any[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (e: any) {
    return e.message
  }
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const shippingMetadata = buildAddressMetadata(
      formData,
      "shipping_address."
    )

    const data = {
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: null,
        company: null,
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: normalizePhoneNumber(formData.get("shipping_address.phone")),
        ...(Object.keys(shippingMetadata).length > 0
          ? { metadata: shippingMetadata }
          : {}),
      },
      email: formData.get("email"),
    } as any

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: null,
        company: null,
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: normalizePhoneNumber(formData.get("billing_address.phone")),
      }
    await updateCart(data)
  } catch (e: any) {
    return e.message
  }

  redirect(
    `/${formData.get("shipping_address.country_code")}/checkout?step=delivery`
  )
}

/**
 * Applies a saved customer address to the current cart as both the shipping and
 * billing address, forwarding the RajaOngkir region metadata so the delivery
 * step can immediately recalculate ongkir. Returns a result object instead of
 * redirecting so the caller can keep control of the loading state.
 *
 * Pass `options.keepExistingBillingAddress` when the cart already holds a
 * meaningful billing address that must not be overwritten — the checkout
 * auto-fill only needs to seed a missing/incomplete shipping address.
 */
export async function applySavedAddressToCart(
  address: HttpTypes.StoreCustomerAddress,
  email?: string,
  options?: { keepExistingBillingAddress?: boolean }
): Promise<{ success: boolean; error: string | null }> {
  try {
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when applying an address")
    }

    const shippingAddress = {
      first_name: address.first_name,
      last_name: address.last_name,
      company: null,
      address_1: address.address_1,
      address_2: null,
      city: address.city,
      postal_code: address.postal_code,
      province: address.province,
      country_code: address.country_code,
      phone: address.phone,
      metadata: rajaongkirMetadataFromAddress(address),
    }

    await updateCart({
      shipping_address: shippingAddress,
      ...(options?.keepExistingBillingAddress
        ? {}
        : { billing_address: shippingAddress }),
      ...(email ? { email } : {}),
    } as HttpTypes.StoreUpdateCart)

    return { success: true, error: null }
  } catch (e: any) {
    return { success: false, error: e.message ?? "Gagal menerapkan alamat." }
  }
}

/**
 * Sets the checkout contact email on the current cart without touching the
 * shipping/billing addresses. Used to keep the cart in sync with the signed-in
 * customer's account email even when a shipping address is already present.
 */
export async function applyCartContactEmail(
  email: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when updating the email")
    }

    await updateCart({ email } as HttpTypes.StoreUpdateCart)

    return { success: true, error: null }
  } catch (e: any) {
    return { success: false, error: e.message ?? "Gagal menyimpan email." }
  }
}

/**
 * Creates a new saved customer address from the checkout modal form and applies
 * it to the cart in a single step, then redirects to the delivery step.
 */
export async function saveAddressAndApplyToCart(
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> {
  const email = (formData.get("email") as string) || undefined

  try {
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when saving an address")
    }

    const metadata = buildAddressMetadata(formData)
    const isFirstAddress = (currentState?.isDefaultShipping as boolean) || false

    const payload = {
      first_name: formData.get("first_name") as string,
      last_name: formData.get("last_name") as string,
      company: readAddressField(formData, "company") ?? null,
      address_1: formData.get("address_1") as string,
      address_2: readAddressField(formData, "address_2") ?? null,
      city: formData.get("city") as string,
      postal_code: formData.get("postal_code") as string,
      province: formData.get("province") as string,
      country_code: formData.get("country_code") as string,
      phone: formData.get("phone") as string,
      address_name: (formData.get("address_name") as string) || null,
      is_default_shipping: isFirstAddress,
      is_default_billing: isFirstAddress,
      ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
    } as HttpTypes.StoreCreateCustomerAddress

    const headers = {
      ...(await getAuthHeaders()),
    }

    await sdk.store.customer.createAddress(payload, {}, headers)

    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)

    const shippingAddress = {
      first_name: payload.first_name,
      last_name: payload.last_name,
      company: payload.company,
      address_1: payload.address_1,
      address_2: payload.address_2,
      city: payload.city,
      postal_code: payload.postal_code,
      province: payload.province,
      country_code: payload.country_code,
      phone: payload.phone,
      metadata,
    }

    await updateCart({
      shipping_address: shippingAddress,
      billing_address: shippingAddress,
      ...(email ? { email } : {}),
    } as HttpTypes.StoreUpdateCart)
  } catch (e: any) {
    return {
      success: false,
      error: e.message ?? "Gagal menyimpan alamat baru.",
    }
  }

  redirect(
    `/${formData.get("country_code") || "id"}/checkout?step=delivery`
  )
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag)

    removeCartId()
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Completes the cart without redirecting so redirect-based providers (Xendit)
 * can send the customer to their hosted invoice after the order is created.
 */
export async function placeOrderForXendit(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag)

    removeCartId()

    return {
      orderId: cartRes.order.id,
      countryCode:
        cartRes.order.shipping_address?.country_code?.toLowerCase() ?? "id",
    }
  }

  throw new Error("The order could not be created. Please try again.")
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag)

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag)

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "force-cache",
  })
}
