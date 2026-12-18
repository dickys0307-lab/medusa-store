"use client"

import { Disclosure } from "@headlessui/react"
import { clx } from "@medusajs/ui"
import { useEffect } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import Spinner from "@modules/common/icons/spinner"
import { useFormStatus } from "react-dom"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

type AccountInfoProps = {
  label: string
  currentInfo: string | React.ReactNode
  isSuccess?: boolean
  isError?: boolean
  errorMessage?: string
  clearState: () => void
  children?: React.ReactNode
  "data-testid"?: string
}

const AccountInfo = ({
  label,
  currentInfo,
  isSuccess,
  isError,
  clearState,
  errorMessage,
  children,
  "data-testid": dataTestid,
}: AccountInfoProps) => {
  const t = useTranslations()
  const { state, close, toggle } = useToggleState()

  const { pending } = useFormStatus()

  const resolvedError = errorMessage ?? t.account.genericError

  const handleToggle = () => {
    clearState()
    setTimeout(() => toggle(), 100)
  }

  useEffect(() => {
    if (isSuccess) {
      close()
    }
  }, [isSuccess, close])

  return (
    <div className="text-sm" data-testid={dataTestid}>
      <div className="flex flex-col gap-4 small:flex-row small:items-start small:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B7080]">
            {label}
          </span>
          <div className="flex flex-1 basis-0 items-center gap-x-4">
            {typeof currentInfo === "string" ? (
              <span
                className="font-semibold text-[#0F3B59]"
                data-testid="current-info"
              >
                {currentInfo}
              </span>
            ) : (
              currentInfo
            )}
          </div>
        </div>

        <button
          type={state ? "reset" : "button"}
          onClick={handleToggle}
          className={clx(
            "inline-flex h-9 w-fit items-center justify-center rounded-circle border px-5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
            state
              ? "border-[#E2E8F0] bg-white text-[#5B7080] hover:border-[#0F3B59] hover:text-[#0F3B59]"
              : "border-[#0F3B59]/25 bg-white text-[#0F3B59] hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
          )}
          data-testid="edit-button"
          data-active={state}
        >
          {state ? t.common.cancel : t.common.edit}
        </button>
      </div>

      <Disclosure>
        <Disclosure.Panel
          static
          className={clx(
            "overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out",
            {
              "max-h-[200px] opacity-100": isSuccess,
              "max-h-0 opacity-0": !isSuccess,
            }
          )}
          data-testid="success-message"
        >
          <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FDF3DE] px-3 py-1.5 text-xs font-semibold text-[#8A6414]">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
            {format(t.account.labelUpdated, { label })}
          </span>
        </Disclosure.Panel>
      </Disclosure>

      <Disclosure>
        <Disclosure.Panel
          static
          className={clx(
            "overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out",
            {
              "max-h-[200px] opacity-100": isError,
              "max-h-0 opacity-0": !isError,
            }
          )}
          data-testid="error-message"
        >
          <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0F3B59] px-3 py-1.5 text-xs font-semibold text-white">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M12 8v5M12 17h.01" />
              <circle cx="12" cy="12" r="9" />
            </svg>
            {resolvedError}
          </span>
        </Disclosure.Panel>
      </Disclosure>

      <Disclosure>
        <Disclosure.Panel
          static
          className={clx(
            "overflow-visible transition-[max-height,opacity] duration-300 ease-in-out",
            {
              "max-h-[1400px] opacity-100": state,
              "max-h-0 opacity-0": !state,
            }
          )}
        >
          <div className="mt-5 flex flex-col gap-y-4">
            <div>{children}</div>
            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={pending}
                className="brand-button-primary !py-2.5 w-full small:w-auto disabled:cursor-not-allowed disabled:opacity-60"
                data-testid="save-button"
              >
                {pending ? (
                  <>
                    <Spinner size={14} />
                    {t.common.saving}
                  </>
                ) : (
                  t.account.saveChanges
                )}
              </button>
            </div>
          </div>
        </Disclosure.Panel>
      </Disclosure>
    </div>
  )
}

export default AccountInfo
