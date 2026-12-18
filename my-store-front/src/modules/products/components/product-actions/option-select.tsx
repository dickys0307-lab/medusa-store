import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import React from "react"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  disabled: boolean
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  current,
  updateOption,
  title,
  "data-testid": dataTestId,
  disabled,
}) => {
  const t = useTranslations()
  const filteredOptions = (option.values ?? []).map((v) => v.value)

  return (
    <div className="flex flex-col gap-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0F3B59]">
          {format(t.product.selectOptionNamed, { title })}
        </span>
        {current && (
          <span className="text-[11px] text-[#5B7080]">{current}</span>
        )}
      </div>
      <div
        className="flex flex-wrap gap-2"
        data-testid={dataTestId}
        role="group"
        aria-label={format(t.product.selectOptionNamed, { title })}
      >
        {filteredOptions.map((v) => {
          const selected = v === current

          return (
            <button
              type="button"
              onClick={() => updateOption(option.id, v)}
              key={v}
              aria-pressed={selected}
              className={clx(
                "h-10 min-w-[3rem] rounded-full border px-4 text-xs font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DBA12C] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40",
                selected
                  ? "border-[#0F3B59] bg-[#0F3B59] text-white shadow-[0_10px_20px_-14px_rgba(15,59,89,0.8)]"
                  : "border-[#E2E8F0] bg-white text-[#0F3B59] hover:-translate-y-0.5 hover:border-[#0F3B59]"
              )}
              disabled={disabled}
              data-testid="option-button"
            >
              {v}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default OptionSelect
