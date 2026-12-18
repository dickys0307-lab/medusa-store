import { Heading, Text } from "@medusajs/ui"
import { getServerTranslations } from "@lib/i18n/server"

import InteractiveLink from "@modules/common/components/interactive-link"
import Cart from "@modules/common/icons/cart"

const EmptyCartMessage = async () => {
  const { t } = await getServerTranslations()
  return (
    <div
      className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white px-6 py-20 text-center shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)] small:py-28"
      data-testid="empty-cart-message"
    >
      <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#FDF3DE] text-[#0F3B59] ring-8 ring-[#FDF3DE]/50">
        <Cart size={26} aria-hidden />
      </span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8A6414]">
        {t.cart.bagLabel}
      </span>
      <Heading
        level="h1"
        className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-[#0F3B59]"
      >
        {t.cart.empty}
      </Heading>
      <Text className="mb-7 mt-3 max-w-[32rem] text-sm leading-6 text-[#5B7080]">
        {t.cart.emptyBody}
      </Text>
      <div className="inline-flex items-center justify-center rounded-full border border-[#0F3B59]/20 bg-white px-6 py-3 transition-colors duration-300 hover:border-[#0F3B59]">
        <InteractiveLink href="/store">{t.cart.exploreProducts}</InteractiveLink>
      </div>
    </div>
  )
}

export default EmptyCartMessage
