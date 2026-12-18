import React from "react"

import AccountNav from "../components/account-nav"
import { HttpTypes } from "@medusajs/types"
import {
  BRAND_WARM_GRAY,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_WHATSAPP_URL,
} from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"

interface AccountLayoutProps {
  customer: HttpTypes.StoreCustomer | null
  children: React.ReactNode
}

const AccountLayout: React.FC<AccountLayoutProps> = async ({
  customer,
  children,
}) => {
  const { t } = await getServerTranslations()
  return (
    <div className="min-h-[calc(100vh-64px)] bg-white" data-testid="account-page">
      <div className="content-container max-w-6xl pb-10 pt-4 small:pb-16 small:pt-8">
        {customer ? (
          <div className="grid grid-cols-1 gap-6 small:grid-cols-[260px_minmax(0,1fr)] small:items-start">
            <aside className="small:sticky small:top-24">
              <AccountNav customer={customer} />
            </aside>
            <main className="min-w-0">{children}</main>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-5xl justify-center py-4">
            {children}
          </div>
        )}

        {customer && (
          <div
            className="mt-10 flex flex-col items-start justify-between gap-5 rounded-[22px] border bg-white px-6 py-6 small:flex-row small:items-center small:px-8"
            style={{ borderColor: BRAND_WARM_GRAY }}
          >
            <div>
              <span className="brand-eyebrow">{t.account.customerCare}</span>
              <h3 className="mt-1 text-lg font-semibold text-[#0F3B59]">
                {t.account.gotQuestions}
              </h3>
              <p className="mt-1 text-sm text-[#5B7080]">
                {t.account.gotQuestionsHint}
              </p>
            </div>
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex items-center gap-x-1 text-sm font-semibold text-[#0F3B59] underline decoration-[#DBA12C] decoration-2 underline-offset-4 transition-colors hover:text-[#8A6414]"
              data-testid="account-support-whatsapp"
            >
              {t.account.chatWhatsapp} {SUPPORT_PHONE_DISPLAY}
            </a>
          </div>
        )}
      </div>
    </div>
  )
}

export default AccountLayout
