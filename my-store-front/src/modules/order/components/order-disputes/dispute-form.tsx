"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useCallback, useMemo, useRef, useState } from "react"

import { createOrderDispute } from "@lib/data/disputes"
import { convertToLocale } from "@lib/util/money"
import {
  DISPUTE_REASON_OPTIONS,
  DISPUTE_RESOLUTION_LABEL,
  EVIDENCE_ACCEPT,
  EVIDENCE_MAX_BYTES,
  EVIDENCE_MAX_FILES,
  EVIDENCE_MAX_MB,
  getDisputeTypeOptions,
  getEvidenceKind,
  type DisputeResolution,
  type DisputeType,
  type OrderDispute,
} from "@lib/util/dispute"

type DisputeFormProps = {
  order: HttpTypes.StoreOrder
  isCod: boolean
  onClose: () => void
  onSubmitted: (dispute: OrderDispute) => void
}

type EvidenceDraft = {
  id: string
  filename: string
  mime_type: string
  data_url: string
  size: number
  kind: "image" | "video"
}

const MAX_DETAIL = 2000

const CloseIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)

const TrashIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
  </svg>
)

const toDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ""))
    reader.onerror = () => reject(new Error("read_failed"))
    reader.readAsDataURL(file)
  })

const defaultResolution = (type: DisputeType): DisputeResolution | null => {
  if (type === "return") {
    return "return_item"
  }
  if (type === "refund") {
    return "refund"
  }
  return null
}

const hasResolutionChoice = (type: DisputeType): boolean =>
  type === "return" || type === "refund"

const DisputeForm = ({ order, isCod, onClose, onSubmitted }: DisputeFormProps) => {
  const typeOptions = useMemo(() => getDisputeTypeOptions(order), [order])

  const [type, setType] = useState<DisputeType>("return")
  const [resolution, setResolution] = useState<DisputeResolution | null>(
    defaultResolution("return")
  )
  const [reasonCode, setReasonCode] = useState<string>("")
  const [reasonDetail, setReasonDetail] = useState<string>("")
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({})
  const [evidence, setEvidence] = useState<EvidenceDraft[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const orderItems = (order.items ?? []).filter((item) => item.id)

  const handleTypeChange = (next: DisputeType) => {
    setType(next)
    setResolution(defaultResolution(next))
    setReasonCode("")
    setError(null)
  }

  const toggleItem = (itemId: string, checked: boolean, max: number) => {
    setSelectedItems((prev) => {
      const next = { ...prev }
      if (checked) {
        next[itemId] = max
      } else {
        delete next[itemId]
      }
      return next
    })
  }

  const changeQty = (itemId: string, value: number, max: number) => {
    const clamped = Math.max(1, Math.min(max, Math.floor(value) || 1))
    setSelectedItems((prev) => ({ ...prev, [itemId]: clamped }))
  }

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) {
        return
      }

      const incoming = Array.from(files)
      const accepted: EvidenceDraft[] = []
      let localError: string | null = null

      const remaining = EVIDENCE_MAX_FILES - evidence.length
      if (remaining <= 0) {
        setError(`Maksimal ${EVIDENCE_MAX_FILES} berkas bukti.`)
        return
      }

      for (const file of incoming.slice(0, remaining)) {
        const kind = getEvidenceKind(file.type)
        if (!kind) {
          localError = `Format "${file.name}" tidak didukung (foto atau video saja).`
          continue
        }
        if (file.size > EVIDENCE_MAX_BYTES) {
          localError = `Berkas "${file.name}" melebihi ${EVIDENCE_MAX_MB} MB.`
          continue
        }
        try {
          const dataUrl = await toDataUrl(file)
          accepted.push({
            id: `${file.name}-${file.size}-${Date.now()}-${accepted.length}`,
            filename: file.name,
            mime_type: file.type,
            data_url: dataUrl,
            size: file.size,
            kind,
          })
        } catch {
          localError = `Gagal membaca berkas "${file.name}".`
        }
      }

      if (accepted.length) {
        setEvidence((prev) => [...prev, ...accepted])
      }
      setError(localError)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    },
    [evidence.length]
  )

  const removeEvidence = (id: string) => {
    setEvidence((prev) => prev.filter((entry) => entry.id !== id))
  }

  const validate = (): string | null => {
    if (!reasonCode) {
      return "Pilih alasan pengajuan terlebih dahulu."
    }
    const detail = reasonDetail.trim()
    if (detail.length < 10) {
      return "Tuliskan detail keterangan minimal 10 karakter."
    }
    if (detail.length > MAX_DETAIL) {
      return `Detail keterangan maksimal ${MAX_DETAIL} karakter.`
    }
    if (evidence.length > EVIDENCE_MAX_FILES) {
      return `Maksimal ${EVIDENCE_MAX_FILES} berkas bukti.`
    }
    return null
  }

  const handleSubmit = async () => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    setError(null)

    const items = Object.entries(selectedItems).map(([orderLineItemId, quantity]) => ({
      order_line_item_id: orderLineItemId,
      quantity,
    }))

    const result = await createOrderDispute(order.id, {
      type,
      resolution: resolution ?? undefined,
      reason_code: reasonCode,
      reason_detail: reasonDetail.trim(),
      items: items.length ? items : undefined,
      evidence: evidence.map((entry) => ({
        filename: entry.filename,
        mime_type: entry.mime_type,
        data_url: entry.data_url,
      })),
    })

    if (result.success) {
      onSubmitted(result.dispute)
      return
    }

    setSubmitting(false)
    setError(result.error)
  }

  const reasonOptions = DISPUTE_REASON_OPTIONS[type] ?? []

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[#0F3B59]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Formulir pengajuan retur & komplain"
      data-testid="dispute-form-overlay"
    >
      <div className="my-4 w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_40px_90px_-40px_rgba(15,59,89,0.6)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5">
          <div>
            <span className="brand-eyebrow">Bantuan</span>
            <h2 className="mt-1 text-lg font-semibold text-[#0F3B59]">
              Ajukan Retur / Komplain
            </h2>
            <p className="mt-1 text-xs text-[#5B7080]">
              Pesanan #{order.display_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] text-[#5B7080] transition-colors hover:border-[#0F3B59] hover:text-[#0F3B59]"
            aria-label="Tutup"
            data-testid="dispute-form-close"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex max-h-[68vh] flex-col gap-6 overflow-y-auto px-6 py-6">
          {/* 1. Jenis pengajuan */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              1. Jenis Pengajuan
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 xsmall:grid-cols-2">
              {typeOptions.map((option) => {
                const active = type === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleTypeChange(option.value)}
                    className={clx(
                      "flex flex-col gap-1 rounded-xl border p-4 text-left transition-all",
                      active
                        ? "border-[#0F3B59] bg-[#EAF1F7] shadow-[0_16px_30px_-26px_rgba(15,59,89,0.7)]"
                        : "border-[#E2E8F0] bg-white hover:border-[#0F3B59]/40"
                    )}
                    data-testid={`dispute-type-${option.value}`}
                  >
                    <span className="text-sm font-semibold text-[#0F3B59]">
                      {option.label}
                    </span>
                    <span className="text-xs leading-5 text-[#5B7080]">
                      {option.description}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 2. Penyelesaian */}
          {hasResolutionChoice(type) && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
                2. Penyelesaian yang Diinginkan
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {(["return_item", "refund"] as DisputeResolution[]).map((value) => {
                  const active = resolution === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setResolution(value)}
                      className={clx(
                        "rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
                        active
                          ? "border-[#0F3B59] bg-[#0F3B59] text-white"
                          : "border-[#0F3B59]/25 bg-white text-[#0F3B59] hover:border-[#0F3B59]"
                      )}
                      data-testid={`dispute-resolution-${value}`}
                    >
                      {DISPUTE_RESOLUTION_LABEL[value]}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 3. Item & jumlah */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {hasResolutionChoice(type) ? "3" : "2"}. Item &amp; Jumlah
            </p>
            <p className="mt-1 text-xs text-[#5B7080]">
              Pilih item yang bermasalah, atau biarkan kosong untuk mengajukan
              seluruh pesanan.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {orderItems.length === 0 ? (
                <p className="text-xs text-[#5B7080]">Pesanan ini tidak memiliki item.</p>
              ) : (
                orderItems.map((item) => {
                  const itemId = item.id as string
                  const max = item.quantity
                  const checked = itemId in selectedItems
                  const qty = selectedItems[itemId] ?? max
                  return (
                    <div
                      key={itemId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3"
                      data-testid={`dispute-item-${itemId}`}
                    >
                      <label className="flex min-w-0 flex-1 items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            toggleItem(itemId, event.target.checked, max)
                          }
                          className="mt-1 h-4 w-4 shrink-0 accent-[#0F3B59]"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-[#0F3B59]">
                            {item.product_title || item.title}
                          </span>
                          <span className="block text-xs text-[#5B7080]">
                            {item.variant_title ? `${item.variant_title} · ` : ""}
                            {convertToLocale({
                              amount: item.total,
                              currency_code: order.currency_code,
                            })}
                          </span>
                        </span>
                      </label>

                      {checked && (
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5B7080]">
                            Jml
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={max}
                            value={qty}
                            onChange={(event) =>
                              changeQty(itemId, Number(event.target.value), max)
                            }
                            className="h-9 w-16 rounded-lg border border-[#E2E8F0] px-2 text-center text-sm text-[#0F3B59] focus:border-[#0F3B59] focus:outline-none"
                            data-testid={`dispute-qty-${itemId}`}
                          />
                          <span className="text-xs text-[#5B7080]">/ {max}</span>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* 4. Alasan */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {hasResolutionChoice(type) ? "4" : "3"}. Alasan
            </p>
            <div className="mt-3 flex flex-col gap-3">
              <select
                value={reasonCode}
                onChange={(event) => setReasonCode(event.target.value)}
                className="brand-field"
                data-testid="dispute-reason-select"
              >
                <option value="">Pilih alasan…</option>
                {reasonOptions.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.label}
                  </option>
                ))}
              </select>

              <textarea
                value={reasonDetail}
                onChange={(event) => setReasonDetail(event.target.value)}
                maxLength={MAX_DETAIL}
                rows={4}
                placeholder="Jelaskan detail kendala yang kamu alami…"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-[#0F3B59] transition-colors placeholder:text-[#94A3B8] focus:border-[#0F3B59] focus:outline-none focus:ring-1 focus:ring-[#0F3B59]"
                data-testid="dispute-reason-detail"
              />
              <span className="self-end text-[10px] text-[#94A3B8]">
                {reasonDetail.length}/{MAX_DETAIL}
              </span>
            </div>

            {isCod && type === "cod_dispute" && (
              <p className="mt-3 rounded-xl bg-[#FDF3DE] px-4 py-3 text-xs leading-5 text-[#8A6414]">
                Pesanan ini menggunakan metode COD. Untuk kendala gagal bayar di
                tempat, paket ditolak, atau paket dikembalikan kurir, admin akan
                mencatatnya sebagai kasus COD tanpa menganggap dana online sudah
                masuk.
              </p>
            )}
          </div>

          {/* 5. Bukti foto/video */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7080]">
              {hasResolutionChoice(type) ? "5" : "4"}. Bukti Foto / Video
            </p>
            <p className="mt-1 text-xs text-[#5B7080]">
              Opsional. Format foto (JPG/PNG/WEBP/GIF) atau video (MP4/MOV/WEBM),
              maksimal {EVIDENCE_MAX_MB} MB per berkas, hingga {EVIDENCE_MAX_FILES}{" "}
              berkas.
            </p>

            <div className="mt-3">
              <label
                className="flex min-h-[44px] w-fit cursor-pointer items-center gap-2 rounded-full border border-[#0F3B59]/25 bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3B59] transition-colors hover:border-[#0F3B59] hover:bg-[#0F3B59] hover:text-white"
                data-testid="dispute-evidence-button"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={EVIDENCE_ACCEPT}
                  multiple
                  className="hidden"
                  onChange={(event) => handleFiles(event.target.files)}
                  data-testid="dispute-evidence-input"
                />
                Tambah Bukti
              </label>
            </div>

            {evidence.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 xsmall:grid-cols-3">
                {evidence.map((entry) => (
                  <div
                    key={entry.id}
                    className="group relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                    data-testid="dispute-evidence-preview"
                  >
                    <div className="flex h-28 items-center justify-center">
                      {entry.kind === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.data_url}
                          alt={entry.filename}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <video
                          src={entry.data_url}
                          className="h-full w-full object-cover"
                          muted
                        />
                      )}
                    </div>
                    <div className="truncate px-2 py-1.5 text-[10px] text-[#5B7080]">
                      {entry.filename}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeEvidence(entry.id)}
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#991B1B] shadow-sm transition-colors hover:bg-[#FEE2E2]"
                      aria-label={`Hapus ${entry.filename}`}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-5 text-[#991B1B]"
              data-testid="dispute-form-error"
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E2E8F0] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-full border border-[#E2E8F0] bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B7080] transition-colors hover:border-[#0F3B59] hover:text-[#0F3B59]"
            data-testid="dispute-form-cancel"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="min-h-[44px] rounded-full bg-[#0F3B59] px-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0B2E45] disabled:cursor-not-allowed disabled:bg-[#0F3B59]/40"
            data-testid="dispute-form-submit"
          >
            {submitting ? "Mengirim…" : "Kirim Pengajuan"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default DisputeForm
