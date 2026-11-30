import { MedusaContainer } from "@medusajs/framework/types"

import { MEMBERSHIP_MODULE } from "./index"
import MembershipModuleService from "./service"

export type VoucherStatus = "available" | "used" | "expired"

export type WalletVoucher = {
  id: string
  customer_id: string
  membership_id: string | null
  promo_code: string
  title: string
  description: string | null
  discount_type: string
  discount_value: number
  min_purchase: number | null
  status: VoucherStatus
  promotion_id: string | null
  expires_at: string | null
  used_at: string | null
  is_expired: boolean
}

const toIso = (value: unknown): string | null => {
  if (!value) {
    return null
  }
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/**
 * Flips any "available" voucher whose validity window has passed to "expired".
 * Runs lazily on wallet reads so the status is always truthful without needing
 * a scheduled job.
 */
export const expireStaleVouchers = async (
  container: MedusaContainer,
  customerId: string
): Promise<void> => {
  if (!customerId) {
    return
  }

  const service = container.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  const vouchers = await service.listCustomerVouchers({
    customer_id: customerId,
    status: "available",
  })

  const now = Date.now()
  const stale = vouchers.filter(
    (voucher) =>
      voucher.expires_at && new Date(voucher.expires_at).getTime() < now
  )

  if (stale.length === 0) {
    return
  }

  await service.updateCustomerVouchers(
    stale.map((voucher) => ({ id: voucher.id, status: "expired" }))
  )
}

const serializeVoucher = (voucher: {
  id: string
  customer_id: string
  membership_id: string | null
  promo_code: string
  title: string
  description: string | null
  discount_type: string
  discount_value: number
  min_purchase: number | null
  status: string
  promotion_id: string | null
  expires_at: Date | string | null
  used_at: Date | string | null
}): WalletVoucher => {
  const expiresAt = toIso(voucher.expires_at)
  const isExpired =
    voucher.status === "expired" ||
    (Boolean(expiresAt) && new Date(expiresAt as string).getTime() < Date.now())

  return {
    id: voucher.id,
    customer_id: voucher.customer_id,
    membership_id: voucher.membership_id,
    promo_code: voucher.promo_code,
    title: voucher.title,
    description: voucher.description,
    discount_type: voucher.discount_type,
    discount_value: voucher.discount_value,
    min_purchase: voucher.min_purchase,
    status: isExpired && voucher.status !== "used" ? "expired" : (voucher.status as VoucherStatus),
    promotion_id: voucher.promotion_id,
    expires_at: expiresAt,
    used_at: toIso(voucher.used_at),
    is_expired: isExpired,
  }
}

/**
 * Returns the customer's full voucher wallet with a computed status, plus a
 * grouped summary the storefront can render as filter tabs.
 */
export const listWallet = async (
  container: MedusaContainer,
  customerId: string
): Promise<{
  vouchers: WalletVoucher[]
  counts: { available: number; used: number; expired: number; total: number }
}> => {
  const service = container.resolve<MembershipModuleService>(MEMBERSHIP_MODULE)

  await expireStaleVouchers(container, customerId)

  const records = await service.listCustomerVouchers(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 200 }
  )

  const vouchers = records.map(serializeVoucher)

  const counts = {
    available: vouchers.filter((voucher) => voucher.status === "available").length,
    used: vouchers.filter((voucher) => voucher.status === "used").length,
    expired: vouchers.filter((voucher) => voucher.status === "expired").length,
    total: vouchers.length,
  }

  return { vouchers, counts }
}
