"use client"

import { useTranslations } from "@lib/context/locale-context"

const PaymentTest = ({ className }: { className?: string }) => {
  const t = useTranslations()
  return (
    <span
      className={`inline-flex items-center rounded-full border border-[#DBA12C]/40 bg-[#FDF3DE] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8A6414] ${
        className ?? ""
      }`}
    >
      <span className="mr-1 font-semibold">{t.checkout.paymentTestAttention}</span>{" "}
      {t.checkout.paymentTestNote}
    </span>
  )
}

export default PaymentTest
