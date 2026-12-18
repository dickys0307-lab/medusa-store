import { HttpTypes } from "@medusajs/types"

/**
 * Refund bank account helpers.
 *
 * The customer's refund destination account is stored under `customer.metadata`
 * so it survives across sessions and can be auto-filled by the admin when a
 * refund is recorded. The metadata keys mirror the backend
 * `modules/dispute/helpers.ts` (`REFUND_ACCOUNT_METADATA_KEYS`) and the admin
 * "Catat Refund" form one-to-one so the field names never drift.
 */
export const REFUND_ACCOUNT_METADATA_KEYS = {
  bank_name: "refund_bank_name",
  account_number: "refund_account_number",
  account_holder: "refund_account_holder",
} as const

export type RefundAccount = {
  bank_name: string | null
  account_number: string | null
  account_holder: string | null
}

export const EMPTY_REFUND_ACCOUNT: RefundAccount = {
  bank_name: null,
  account_number: null,
  account_holder: null,
}

/** Reads the customer's saved refund account from metadata (or all nulls). */
export const readRefundAccount = (
  metadata?: Record<string, unknown> | null
): RefundAccount => {
  const meta = metadata ?? {}
  const read = (key: string): string | null => {
    const value = meta[key]
    return typeof value === "string" && value.trim() ? value.trim() : null
  }

  return {
    bank_name: read(REFUND_ACCOUNT_METADATA_KEYS.bank_name),
    account_number: read(REFUND_ACCOUNT_METADATA_KEYS.account_number),
    account_holder: read(REFUND_ACCOUNT_METADATA_KEYS.account_holder),
  }
}

/** Convenience reader for a customer object. */
export const getCustomerRefundAccount = (
  customer: HttpTypes.StoreCustomer | null | undefined
): RefundAccount =>
  readRefundAccount(
    (customer?.metadata as Record<string, unknown> | null | undefined) ?? null
  )

/** True when at least one bank account field is filled. */
export const hasRefundAccount = (account: RefundAccount): boolean =>
  Boolean(
    account.bank_name || account.account_number || account.account_holder
  )
