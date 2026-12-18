import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import {
  CUSTOM_EMAIL_TRIGGERS,
  resolveEmailNotificationService,
} from "../../../../modules/email-notification/custom-types"

type UpdateBody = {
  name?: string
  subject?: string
  body?: string
  trigger?: string
  description?: string | null
  is_active?: boolean
}

const isKnownTrigger = (value: string): boolean =>
  (CUSTOM_EMAIL_TRIGGERS as readonly string[]).includes(value)

/**
 * POST   /admin/email-notification-types/:id -> update an existing type.
 * DELETE /admin/email-notification-types/:id -> remove a type.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const body = (req.body ?? {}) as UpdateBody

  const service = resolveEmailNotificationService(req.scope)
  const existing = await service.retrieveEmailNotificationType(id).catch(() => null)

  if (!existing) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Tipe email tidak ditemukan."
    )
  }

  const update: {
    id: string
    name?: string
    subject?: string
    body?: string
    trigger?: string
    description?: string | null
    is_active?: boolean
  } = { id }

  if (body.name !== undefined) {
    const value = body.name.trim()
    if (!value) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Nama tipe wajib diisi.")
    }
    update.name = value
  }

  if (body.subject !== undefined) {
    const value = body.subject.trim()
    if (!value) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Subjek email wajib diisi.")
    }
    update.subject = value
  }

  if (body.body !== undefined) {
    const value = body.body.trim()
    if (!value) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Isi pesan wajib diisi.")
    }
    update.body = value
  }

  if (body.trigger !== undefined) {
    const value = body.trigger.trim() || "manual"
    if (!isKnownTrigger(value)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Pemicu "${value}" tidak dikenal.`
      )
    }
    update.trigger = value
  }

  if (body.description !== undefined) {
    update.description = body.description?.trim() || null
  }

  if (body.is_active !== undefined) {
    update.is_active = Boolean(body.is_active)
  }

  const updated = await service.updateEmailNotificationTypes(update)

  res.json({ type: Array.isArray(updated) ? updated[0] : updated })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params

  const service = resolveEmailNotificationService(req.scope)
  const existing = await service.retrieveEmailNotificationType(id).catch(() => null)

  if (!existing) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Tipe email tidak ditemukan."
    )
  }

  await service.deleteEmailNotificationTypes(id)

  res.json({ id, deleted: true })
}
