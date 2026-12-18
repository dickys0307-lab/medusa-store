import type { MedusaContainer } from "@medusajs/framework/types"

import { EMAIL_NOTIFICATION_MODULE } from "./index"
import EmailNotificationModuleService from "./service"

/**
 * Lifecycle hooks an admin-created email type can be bound to.
 *
 * "manual" means the type is only sent on demand from the Admin page. Every
 * other value mirrors an existing notification flow; when a type is bound to a
 * trigger and active, it replaces the built-in template for that event.
 */
export const CUSTOM_EMAIL_TRIGGERS = [
  "manual",
  "order_placed",
  "payment_captured",
  "order_shipped",
  "order_canceled",
  "order_completed",
  "dispute_submitted",
  "dispute_under_review",
  "dispute_approved",
  "dispute_rejected",
  "dispute_received",
  "refund_processed",
] as const

export type CustomEmailTrigger = (typeof CUSTOM_EMAIL_TRIGGERS)[number]

export const CUSTOM_EMAIL_TRIGGER_LABEL: Record<string, string> = {
  manual: "Kirim Manual (hanya dari halaman Notifikasi Email)",
  order_placed: "Pesanan Dibuat / Menunggu Bayar",
  payment_captured: "Pembayaran Berhasil / Lunas",
  order_shipped: "Pesanan Dikirim",
  order_canceled: "Pesanan Dibatalkan",
  order_completed: "Pesanan Selesai",
  dispute_submitted: "Pengajuan Retur / Komplain Diterima",
  dispute_under_review: "Pengajuan Sedang Ditinjau",
  dispute_approved: "Pengajuan Retur / Komplain Disetujui",
  dispute_rejected: "Pengajuan Retur / Komplain Ditolak",
  dispute_received: "Barang Retur Diterima",
  refund_processed: "Dana Refund Ditransfer / Dicatat",
}

export type CustomEmailTemplateRecord = {
  id: string
  key: string
  name: string
  subject: string
  body: string
  trigger: string
  description?: string | null
  is_active?: boolean | null
}

export const resolveEmailNotificationService = (
  container: MedusaContainer
): EmailNotificationModuleService =>
  container.resolve<EmailNotificationModuleService>(EMAIL_NOTIFICATION_MODULE)

/**
 * Returns the active custom template bound to a given trigger (the most
 * recently created one wins), or `undefined` when the built-in template should
 * be used. Never throws: a lookup failure must not break the notification flow.
 */
export const findActiveCustomTemplate = async (
  container: MedusaContainer,
  trigger: CustomEmailTrigger
): Promise<CustomEmailTemplateRecord | undefined> => {
  if (trigger === "manual") {
    return undefined
  }

  try {
    const service = resolveEmailNotificationService(container)
    const rows = (await service.listEmailNotificationTypes(
      { trigger, is_active: true },
      { order: { created_at: "DESC" }, take: 1 }
    )) as CustomEmailTemplateRecord[]

    return rows?.[0]
  } catch {
    return undefined
  }
}
