import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import {
  CUSTOM_EMAIL_TRIGGERS,
  resolveEmailNotificationService,
} from "../../../modules/email-notification/custom-types"

type CreateBody = {
  name?: string
  key?: string
  subject?: string
  body?: string
  trigger?: string
  description?: string | null
  is_active?: boolean
}

const isKnownTrigger = (value: string): boolean =>
  (CUSTOM_EMAIL_TRIGGERS as readonly string[]).includes(value)

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60)

/**
 * GET  /admin/email-notification-types -> list every admin-managed email type.
 * POST /admin/email-notification-types -> create a new type + template.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = resolveEmailNotificationService(req.scope)

  const types = await service.listEmailNotificationTypes(
    {},
    { order: { created_at: "DESC" } }
  )

  res.json({ types, count: types.length })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as CreateBody

  const name = body.name?.trim()
  const subject = body.subject?.trim()
  const content = body.body?.trim()
  const trigger = (body.trigger?.trim() || "manual").trim()

  if (!name || !subject || !content) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nama tipe, subjek email, dan isi pesan wajib diisi."
    )
  }

  if (!isKnownTrigger(trigger)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Pemicu "${trigger}" tidak dikenal.`
    )
  }

  const service = resolveEmailNotificationService(req.scope)

  let key = slugify(body.key?.trim() || name) || `tipe_${Date.now().toString(36)}`
  const existing = await service.listEmailNotificationTypes({ key })
  if (existing.length > 0) {
    key = `${key}_${Date.now().toString(36).slice(-4)}`
  }

  const created = await service.createEmailNotificationTypes({
    key,
    name,
    subject,
    body: content,
    trigger,
    description: body.description?.trim() || null,
    is_active: body.is_active !== false,
  })

  res.status(201).json({ type: created })
}
