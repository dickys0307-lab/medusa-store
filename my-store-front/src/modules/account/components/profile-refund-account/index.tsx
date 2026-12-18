"use client"

import React, { useEffect, useActionState } from "react"

import Input from "@modules/common/components/input"

import AccountInfo from "../account-info"
import { HttpTypes } from "@medusajs/types"
import { saveRefundAccount } from "@lib/data/customer"
import { getCustomerRefundAccount } from "@lib/util/refund-account"
import { useTranslations } from "@lib/context/locale-context"

type ProfileRefundAccountProps = {
  customer: HttpTypes.StoreCustomer
}

/**
 * Lets the customer save the bank account used for manual refunds. The field
 * names mirror the admin "Catat Refund" form so the admin form can auto-fill.
 */
const ProfileRefundAccount: React.FC<ProfileRefundAccountProps> = ({
  customer,
}) => {
  const t = useTranslations()
  const [successState, setSuccessState] = React.useState(false)

  const account = getCustomerRefundAccount(customer)
  const filled = Boolean(
    account.bank_name || account.account_number || account.account_holder
  )

  const [state, formAction] = useActionState(saveRefundAccount, {
    error: null as string | null,
    success: false,
  })

  const clearState = () => {
    setSuccessState(false)
  }

  useEffect(() => {
    setSuccessState(state.success)
  }, [state])

  const currentInfo = filled ? (
    <div className="flex flex-col font-semibold text-[#0F3B59]">
      <span>{account.bank_name || "—"}</span>
      <span>{account.account_number || "—"}</span>
      <span>{account.account_holder || "—"}</span>
    </div>
  ) : (
    t.account.noRefundAccount
  )

  return (
    <form action={formAction} className="w-full" onReset={clearState}>
      <AccountInfo
        label={t.account.refundAccount}
        currentInfo={currentInfo}
        isSuccess={successState}
        isError={!!state.error}
        errorMessage={state.error ?? undefined}
        clearState={clearState}
        data-testid="account-refund-account-editor"
      >
        <div className="grid grid-cols-1 gap-y-2">
          <Input
            label={t.account.bankName}
            name="refund_bank_name"
            defaultValue={account.bank_name ?? ""}
            data-testid="refund-bank-name-input"
          />
          <Input
            label={t.account.accountNumber}
            name="refund_account_number"
            defaultValue={account.account_number ?? ""}
            data-testid="refund-account-number-input"
          />
          <Input
            label={t.account.accountHolder}
            name="refund_account_holder"
            defaultValue={account.account_holder ?? ""}
            data-testid="refund-account-holder-input"
          />
        </div>
      </AccountInfo>
    </form>
  )
}

export default ProfileRefundAccount
