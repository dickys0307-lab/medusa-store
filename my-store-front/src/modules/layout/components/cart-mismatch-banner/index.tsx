"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { StoreCart, StoreCustomer } from "@medusajs/types"

import { syncCartWithCustomer } from "@lib/data/cart"

/**
 * Silent cart/customer reconciler.
 *
 * Renders nothing: when a signed-in customer still has a cart that is not yet
 * linked to them, it transfers the cart in the background (retrying the exact
 * step the old orange banner used to ask for) and, if the stored cart turns out
 * to be stale, clears the cookie. The customer only ever sees a working cart —
 * never a warning banner.
 */
export default function CartAutoSync({
  customer,
  cart,
}: {
  customer: StoreCustomer
  cart: StoreCart
}) {
  const router = useRouter()
  const attempted = useRef(false)

  const needsSync = Boolean(customer) && !cart.customer_id

  useEffect(() => {
    if (!needsSync || attempted.current) {
      return
    }

    // Guard against retry loops across remounts for the same cart.
    const guardKey = `cart-sync:${cart.id}`
    try {
      if (sessionStorage.getItem(guardKey)) {
        return
      }
      sessionStorage.setItem(guardKey, "1")
    } catch {
      // sessionStorage can be unavailable (private mode); fall back to the ref.
    }

    attempted.current = true

    // Best-effort, fire-and-forget: the helper never throws.
    syncCartWithCustomer()
      .catch(() => {})
      .finally(() => router.refresh())
  }, [needsSync, cart.id, router])

  return null
}
