import { Button, Heading, Text } from "@medusajs/ui"
import { BRAND_SECONDARY_BUTTON } from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import User from "@modules/common/icons/user"

const SignInPrompt = async () => {
  const { t } = await getServerTranslations()
  return (
    <div className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_20px_60px_-54px_rgba(15,59,89,0.5)] small:flex-row small:items-center small:justify-between">
      <div className="flex items-start gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDF3DE] text-[#0F3B59]">
          <User size={18} aria-hidden />
        </span>
        <div>
          <Heading
            level="h2"
            className="text-base font-semibold text-[#0F3B59]"
          >
            {t.auth.haveAccount}
          </Heading>
          <Text className="mt-1 text-sm text-[#5B7080]">
            {t.cart.signInSubtitle}
          </Text>
        </div>
      </div>
      <div>
        <LocalizedClientLink href="/account">
          <Button
            variant="secondary"
            className={`!h-10 !rounded-full !px-6 !text-[11px] !font-semibold !uppercase !tracking-[0.14em] !transition-all !duration-300 hover:!-translate-y-0.5 ${BRAND_SECONDARY_BUTTON}`}
            data-testid="sign-in-button"
          >
            {t.auth.signIn}
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default SignInPrompt
