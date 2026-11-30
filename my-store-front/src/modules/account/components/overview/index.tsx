import ChevronDown from "@modules/common/icons/chevron-down"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { BRAND_WARM_GRAY } from "@lib/brand"

type OverviewProps = {
  customer: HttpTypes.StoreCustomer | null
  orders: HttpTypes.StoreOrder[] | null
}

const Overview = ({ customer, orders }: OverviewProps) => {
  const completion = getProfileCompletion(customer)
  const orderCount = orders?.length ?? 0

  return (
    <div className="flex flex-col gap-6" data-testid="overview-page-wrapper">
      <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
        <div>
          <span className="brand-eyebrow">Overview</span>
          <h1
            className="mt-1 text-2xl font-semibold tracking-tight text-[#0F3B59] small:text-3xl"
            data-testid="welcome-message"
            data-value={customer?.first_name}
          >
            Hello {customer?.first_name || "there"}
          </h1>
          <p className="mt-1 text-sm text-[#5B7080]">
            Signed in as{" "}
            <span
              className="font-semibold text-[#0F3B59]"
              data-testid="customer-email"
              data-value={customer?.email}
            >
              {customer?.email}
            </span>
          </p>
        </div>

        <LocalizedClientLink
          href="/store"
          prefetch
          className="brand-button-primary w-fit"
        >
          Continue shopping
        </LocalizedClientLink>
      </div>

      <div className="grid grid-cols-1 gap-4 xsmall:grid-cols-3">
        <div className="brand-card !p-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            Profile completion
          </span>
          <div className="mt-2 flex items-end gap-2">
            <span
              className="text-3xl font-semibold leading-none text-[#0F3B59]"
              data-testid="customer-profile-completion"
              data-value={completion}
            >
              {completion}%
            </span>
          </div>
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#EAF1F7]">
            <div
              className="h-full rounded-full bg-[#DBA12C]"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>

        <div className="brand-card !p-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            Saved addresses
          </span>
          <div className="mt-2 flex items-end gap-2">
            <span
              className="text-3xl font-semibold leading-none text-[#0F3B59]"
              data-testid="addresses-count"
              data-value={customer?.addresses?.length || 0}
            >
              {customer?.addresses?.length || 0}
            </span>
            <span className="pb-1 text-xs uppercase tracking-[0.14em] text-[#5B7080]">
              saved
            </span>
          </div>
          <LocalizedClientLink
            href="/account/addresses"
            prefetch
            className="mt-4 inline-flex text-xs font-semibold text-[#0F3B59] underline decoration-[#DBA12C] decoration-2 underline-offset-4"
          >
            Manage addresses
          </LocalizedClientLink>
        </div>

        <div className="brand-card !p-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            Orders placed
          </span>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-3xl font-semibold leading-none text-[#0F3B59]">
              {orderCount}
            </span>
            <span className="pb-1 text-xs uppercase tracking-[0.14em] text-[#5B7080]">
              total
            </span>
          </div>
          <LocalizedClientLink
            href="/account/orders"
            prefetch
            className="mt-4 inline-flex text-xs font-semibold text-[#0F3B59] underline decoration-[#DBA12C] decoration-2 underline-offset-4"
          >
            View all orders
          </LocalizedClientLink>
        </div>
      </div>

      <section className="brand-card">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="brand-eyebrow">Activity</span>
            <h2 className="mt-1 text-xl font-semibold text-[#0F3B59]">
              Recent orders
            </h2>
          </div>
          {orders && orders.length > 0 && (
            <LocalizedClientLink
              href="/account/orders"
              prefetch
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F3B59] transition-colors hover:text-[#8A6414]"
            >
              See all
            </LocalizedClientLink>
          )}
        </div>

        <ul className="mt-5 flex flex-col gap-3" data-testid="orders-wrapper">
          {orders && orders.length > 0 ? (
            orders.slice(0, 5).map((order) => (
              <li
                key={order.id}
                data-testid="order-wrapper"
                data-value={order.id}
              >
                <LocalizedClientLink
                  href={`/account/orders/details/${order.id}`}
                  prefetch
                  className="group flex flex-col gap-3 rounded-xl border border-[#E2E8F0] px-4 py-4 transition-colors hover:border-[#0F3B59] hover:bg-[#F8FAFC] small:flex-row small:items-center small:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF1F7] text-xs font-semibold text-[#0F3B59]">
                      #{order.display_id}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#0F3B59]">
                        Order #
                        <span
                          data-testid="order-id"
                          data-value={order.display_id}
                        >
                          {order.display_id}
                        </span>
                      </p>
                      <p className="text-xs text-[#5B7080]">
                        <span data-testid="order-created-date">
                          {new Date(order.created_at).toDateString()}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 small:justify-end">
                    <span className="text-sm font-semibold text-[#0F3B59]">
                      <span data-testid="order-amount">
                        {convertToLocale({
                          amount: order.total,
                          currency_code: order.currency_code,
                        })}
                      </span>
                    </span>
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] text-[#0F3B59] transition-colors group-hover:border-[#0F3B59] group-hover:bg-[#0F3B59] group-hover:text-white"
                      data-testid="open-order-button"
                    >
                      <ChevronDown className="-rotate-90" />
                    </span>
                  </div>
                </LocalizedClientLink>
              </li>
            ))
          ) : (
            <li
              className="flex flex-col items-start gap-3 rounded-xl border border-dashed px-5 py-8"
              style={{ borderColor: BRAND_WARM_GRAY }}
              data-testid="no-orders-message"
            >
              <span className="brand-badge-gold">No orders yet</span>
              <p className="text-sm text-[#5B7080]">
                When you place your first order, it will show up here.
              </p>
              <LocalizedClientLink
                href="/store"
                prefetch
                className="brand-button-ghost !px-4 !py-2"
              >
                Browse products
              </LocalizedClientLink>
            </li>
          )}
        </ul>
      </section>
    </div>
  )
}

const getProfileCompletion = (customer: HttpTypes.StoreCustomer | null) => {
  let count = 0

  if (!customer) {
    return 0
  }

  if (customer.email) {
    count++
  }

  if (customer.first_name && customer.last_name) {
    count++
  }

  if (customer.phone) {
    count++
  }

  const billingAddress = customer.addresses?.find(
    (addr) => addr.is_default_billing
  )

  if (billingAddress) {
    count++
  }

  return Math.round((count / 4) * 100)
}

export default Overview
