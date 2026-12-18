import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { FLASH_SALE_MODULE } from "../../../../modules/flash-sale"
import FlashSaleModuleService from "../../../../modules/flash-sale/service"
import {
  normalizeRibbonColor,
  toRibbonCode,
} from "../../../../modules/flash-sale/helpers"

type RibbonTypeBody = {
  label?: string
  code?: string
  color?: string
}

/** Re-throws known Medusa errors untouched, and wraps the rest with a clear message. */
const toRibbonError = (error: unknown, fallback: string): MedusaError => {
  if (error instanceof MedusaError) {
    return error
  }
  const detail = error instanceof Error ? error.message : String(error)
  return new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    `${fallback}: ${detail}`
  )
}

/**
 * GET /admin/flash-sale/ribbon-types
 * Lists every custom ribbon type the admin has created, oldest first.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const ribbon_types = await service
    .listRibbonTypes({}, { take: 200, order: { created_at: "ASC" } })
    .catch((error) => {
      throw toRibbonError(error, "Gagal memuat daftar tipe ribbon")
    })

  res.json({ ribbon_types, count: ribbon_types.length })
}

/**
 * POST /admin/flash-sale/ribbon-types
 * Creates a custom ribbon type. `label` is required; `code` is derived from the
 * label when omitted, and must be unique across custom ribbons.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as RibbonTypeBody
  const service = req.scope.resolve<FlashSaleModuleService>(FLASH_SALE_MODULE)

  const label = body.label?.trim()
  if (!label) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nama / label ribbon wajib diisi."
    )
  }

  const code = toRibbonCode(body.code?.trim() || label)
  if (!code) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Kode ribbon tidak valid. Gunakan huruf, angka, atau garis bawah."
    )
  }

  const ribbon_type = await (async () => {
    const existing = await service.listRibbonTypes({ code })
    if (existing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Kode ribbon "${code}" sudah digunakan.`
      )
    }

    const [created] = await service.createRibbonTypes([
      {
        label,
        code,
        color: normalizeRibbonColor(body.color),
      },
    ])

    return created
  })().catch((error) => {
    throw toRibbonError(error, "Gagal menyimpan tipe ribbon")
  })

  res.status(201).json({ ribbon_type })
}
