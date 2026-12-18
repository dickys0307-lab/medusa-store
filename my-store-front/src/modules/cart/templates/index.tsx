import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import { HttpTypes } from "@medusajs/types"
import { BRAND_CARD } from "@lib/brand"
import { getServerTranslations } from "@lib/i18n/server"
import Cart from "@modules/common/icons/cart"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const CartTemplate = async ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const { t } = await getServerTranslations()
  return (
    <div className="min-h-[60vh] bg-white">
      <div
        className="content-container pb-10 pt-4 small:pb-14 small:pt-6"
        data-testid="cart-container"
      >
        {cart?.items?.length ? (
          <>
            <div className="mb-9 flex flex-col gap-5 small:flex-row small:items-end small:justify-between">
              <div className="flex items-start gap-4">
                <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FDF3DE] text-[#0F3B59] small:flex">
                  <Cart size={22} aria-hidden />
                </span>
                <div>
                  <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#5B7080]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#DBA12C]" />
                    {t.cart.bagLabel}
                  </span>
                  <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-[#0F3B59] small:text-4xl">
                    {t.cart.title}
                  </h1>
                  <p className="mt-2 max-w-md text-sm leading-6 text-[#5B7080]">
                    {t.cart.intro}
                  </p>
                </div>
              </div>
              <LocalizedClientLink
                href="/store"
                className="group inline-flex w-fit items-center gap-2 rounded-full border border-[#0F3B59]/20 bg-white px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0F3B59] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
              >
                {t.cart.continueShopping}
                <span
                  aria-hidden
                  className="transition-transform duration-300 group-hover:translate-x-0.5"
                >
                  &#8594;
                </span>
              </LocalizedClientLink>
            </div>

            <div className="grid grid-cols-1 gap-8 small:grid-cols-[minmax(0,1fr)_390px] small:items-start large:gap-12">
              <div className="flex flex-col gap-y-6">
                {!customer && <SignInPrompt />}
                <ItemsTemplate cart={cart} />
              </div>

              <aside className="relative">
                <div className="sticky top-24">
                  {cart && cart.region && (
                    <div className={`${BRAND_CARD} overflow-hidden`}>
                      <div className="h-1 w-full bg-gradient-to-r from-[#0F3B59] via-[#0F3B59] to-[#DBA12C]" />
                      <div className="p-5 small:p-6">
                        <Summary cart={cart as any} />
                      </div>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </>
        ) : (
          <div className="mx-auto max-w-3xl">
            <EmptyCartMessage />
          </div>
        )}
      </div>
    </div>
  )
}

export default CartTemplate
