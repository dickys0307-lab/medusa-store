"use client"

import { clx } from "@medusajs/ui"
import { ArrowRightOnRectangle } from "@medusajs/icons"
import { useParams, usePathname } from "next/navigation"

import ChevronDown from "@modules/common/icons/chevron-down"
import User from "@modules/common/icons/user"
import MapPin from "@modules/common/icons/map-pin"
import Package from "@modules/common/icons/package"
import Heart from "@modules/common/icons/heart"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { signout } from "@lib/data/customer"
import { useTranslations } from "@lib/context/locale-context"
import type { Messages } from "@lib/i18n"

const OverviewIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M3 9.5 10 3l7 6.5" />
    <path d="M5 8.5V17h10V8.5" />
    <path d="M8.5 17v-4.5h3V17" />
  </svg>
)

const TicketIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M3 7.5V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v1.5a1.5 1.5 0 0 0 0 5V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-1.5a1.5 1.5 0 0 0 0-5Z" />
    <path d="M8.5 8v4" />
  </svg>
)

const BankIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M3 8.5 10 4l7 4.5" />
    <path d="M4 8.5V16h12V8.5" />
    <path d="M7 10.5V16M10 10.5V16M13 10.5V16" />
  </svg>
)

const GearIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <circle cx="10" cy="10" r="2.6" />
    <path d="M16.2 11.6a1.4 1.4 0 0 0 .3 1.5l.1.1a1.6 1.6 0 1 1-2.3 2.3l-.1-.1a1.4 1.4 0 0 0-1.5-.3 1.4 1.4 0 0 0-.8 1.3v.2a1.6 1.6 0 1 1-3.2 0v-.1a1.4 1.4 0 0 0-.9-1.3 1.4 1.4 0 0 0-1.5.3l-.1.1a1.6 1.6 0 1 1-2.3-2.3l.1-.1a1.4 1.4 0 0 0 .3-1.5 1.4 1.4 0 0 0-1.3-.8H3a1.6 1.6 0 1 1 0-3.2h.1a1.4 1.4 0 0 0 1.3-.9 1.4 1.4 0 0 0-.3-1.5l-.1-.1a1.6 1.6 0 1 1 2.3-2.3l.1.1a1.4 1.4 0 0 0 1.5.3 1.4 1.4 0 0 0 .8-1.3V3a1.6 1.6 0 1 1 3.2 0v.1a1.4 1.4 0 0 0 .8 1.3 1.4 1.4 0 0 0 1.5-.3l.1-.1a1.6 1.6 0 1 1 2.3 2.3l-.1.1a1.4 1.4 0 0 0-.3 1.5v.1a1.4 1.4 0 0 0 1.3.8h.2a1.6 1.6 0 1 1 0 3.2h-.1a1.4 1.4 0 0 0-1.3.8Z" />
  </svg>
)

type NavLabelKey = keyof Messages["account"]

const NAV_ITEMS: {
  href: string
  labelKey: NavLabelKey
  testId: string
  icon: React.ReactNode
}[] = [
  {
    href: "/account",
    labelKey: "overview",
    testId: "overview-link",
    icon: <OverviewIcon />,
  },
  {
    href: "/account/profile",
    labelKey: "profile",
    testId: "profile-link",
    icon: <User size={18} />,
  },
  {
    href: "/account/addresses",
    labelKey: "addresses",
    testId: "addresses-link",
    icon: <MapPin size={18} />,
  },
  {
    href: "/account/rekening",
    labelKey: "rekening",
    testId: "rekening-link",
    icon: <BankIcon />,
  },
  {
    href: "/account/orders",
    labelKey: "orders",
    testId: "orders-link",
    icon: <Package size={18} />,
  },
  {
    href: "/account/favorite",
    labelKey: "favorite",
    testId: "favorite-link",
    icon: <Heart size={18} />,
  },
  {
    href: "/account/vouchers",
    labelKey: "vouchers",
    testId: "vouchers-link",
    icon: <TicketIcon />,
  },
  {
    href: "/account/setting",
    labelKey: "setting",
    testId: "setting-link",
    icon: <GearIcon />,
  },
]

const AccountNav = ({
  customer,
}: {
  customer: HttpTypes.StoreCustomer | null
}) => {
  const route = usePathname()
  const { countryCode } = useParams() as { countryCode: string }
  const t = useTranslations()

  const handleLogout = async () => {
    await signout(countryCode)
  }

  const initials = `${customer?.first_name?.[0] ?? ""}${
    customer?.last_name?.[0] ?? ""
  }`.toUpperCase()

  return (
    <div>
      {/* Mobile */}
      <div className="small:hidden" data-testid="mobile-account-nav">
        <div className="brand-card !p-0 overflow-hidden">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] px-5 py-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-circle bg-[#0F3B59] text-sm font-semibold text-white">
              {initials || <User size={18} />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#0F3B59]">
                {customer?.first_name
                  ? `${customer.first_name} ${customer.last_name ?? ""}`
                  : t.account.title}
              </p>
              <p className="truncate text-xs text-[#5B7080]">
                {customer?.email}
              </p>
            </div>
          </div>

          {route !== `/${countryCode}/account` ? (
            <LocalizedClientLink
              href="/account"
              prefetch
              className="flex items-center gap-x-2 px-5 py-4 text-sm font-semibold text-[#0F3B59]"
              data-testid="account-main-link"
            >
              <ChevronDown className="transform rotate-90" />
              <span>{t.account.backToAccount}</span>
            </LocalizedClientLink>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink
                    href={item.href}
                    prefetch
                    className="flex items-center justify-between px-5 py-4 text-sm text-[#0F3B59]"
                    data-testid={item.testId}
                  >
                    <span className="flex items-center gap-x-3">
                      {item.icon}
                      <span>{t.account[item.labelKey]}</span>
                    </span>
                    <ChevronDown className="transform -rotate-90" />
                  </LocalizedClientLink>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-5 py-4 text-sm text-[#0F3B59]"
                  onClick={handleLogout}
                  data-testid="logout-button"
                >
                  <span className="flex items-center gap-x-3">
                    <ArrowRightOnRectangle />
                    <span>{t.account.logout}</span>
                  </span>
                  <ChevronDown className="transform -rotate-90" />
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden small:block" data-testid="account-nav">
        <div className="brand-card overflow-hidden !p-0">
          <div className="border-b border-[#E2E8F0] px-5 py-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-circle bg-[#0F3B59] text-sm font-semibold text-white">
                {initials || <User size={18} />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#0F3B59]">
                  {customer?.first_name
                    ? `${customer.first_name} ${customer.last_name ?? ""}`
                    : t.account.title}
                </p>
                <p className="truncate text-xs text-[#5B7080]">
                  {customer?.email}
                </p>
              </div>
            </div>
          </div>

          <nav className="p-2">
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <AccountNavLink
                    href={item.href}
                    route={route!}
                    icon={item.icon}
                    data-testid={item.testId}
                  >
                    {t.account[item.labelKey]}
                  </AccountNavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="border-t border-[#E2E8F0] p-2">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-x-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#5B7080] transition-colors hover:bg-[#FDF3DE] hover:text-[#8A6414]"
              data-testid="logout-button"
            >
              <ArrowRightOnRectangle />
              {t.account.logout}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

type AccountNavLinkProps = {
  href: string
  route: string
  children: React.ReactNode
  icon?: React.ReactNode
  "data-testid"?: string
}

const AccountNavLink = ({
  href,
  route,
  children,
  icon,
  "data-testid": dataTestId,
}: AccountNavLinkProps) => {
  const { countryCode }: { countryCode: string } = useParams()

  const active = route.split(countryCode)[1] === href

  return (
    <LocalizedClientLink
      href={href}
      prefetch
      className={clx(
        "group relative flex items-center gap-x-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
        active
          ? "bg-[#EAF1F7] font-semibold text-[#0F3B59]"
          : "font-medium text-[#5B7080] hover:bg-[#F8FAFC] hover:text-[#0F3B59]"
      )}
      data-testid={dataTestId}
    >
      <span
        className={clx(
          "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full transition-opacity",
          active ? "bg-[#DBA12C] opacity-100" : "opacity-0"
        )}
        aria-hidden
      />
      <span className="text-current">{icon}</span>
      {children}
    </LocalizedClientLink>
  )
}

export default AccountNav
