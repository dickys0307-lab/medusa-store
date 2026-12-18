"use client"

import { BRAND_MIST, BRAND_NAVY, BRAND_WARM_GRAY } from "@lib/brand"
import type { CatalogChip } from "@lib/util/catalog"
import { useTranslations } from "@lib/context/locale-context"
import { format } from "@lib/i18n"

import { CloseIcon } from "./icons"

/**
 * Removable chips for every active refinement plus a one-click reset — the
 * quick way to see (and undo) what is currently narrowing the results.
 */
export default function CatalogActiveChips({
  chips,
  onRemove,
  onReset,
}: {
  chips: CatalogChip[]
  onRemove: (chip: CatalogChip) => void
  onReset: () => void
}) {
  const t = useTranslations()
  if (chips.length === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip, index) => (
        <button
          key={`${chip.kind}-${chip.facet ?? chip.label}-${index}`}
          type="button"
          onClick={() => onRemove(chip)}
          className="inline-flex max-w-full items-center gap-1.5 rounded-circle border px-3 py-1.5 text-[10px] font-semibold transition-colors hover:border-[#0F3B59]"
          style={{ borderColor: BRAND_WARM_GRAY, backgroundColor: BRAND_MIST, color: BRAND_NAVY }}
          aria-label={format(t.store.removeFilter, { label: chip.label })}
        >
          <span className="truncate">{chip.label}</span>
          <CloseIcon size={11} />
        </button>
      ))}

      {chips.length > 1 && (
        <button
          type="button"
          onClick={onReset}
          className="rounded-circle border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-[#0F3B59] hover:text-white"
          style={{ borderColor: `${BRAND_NAVY}33`, color: BRAND_NAVY }}
        >
          {t.store.clearAll}
        </button>
      )}
    </div>
  )
}
