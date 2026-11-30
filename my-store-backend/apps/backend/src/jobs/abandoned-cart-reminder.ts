import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { runAbandonedCartReminder } from "../modules/email-notification/notifier"

/**
 * Periodically scans for abandoned carts and sends a single reminder email.
 *
 * A cart qualifies when it is not completed, has a customer email and at least
 * one item, has not been touched for `ABANDONED_CART_DELAY_MINUTES` (default
 * 60) and has not been reminded before (`metadata.abandoned_reminder_sent_at`).
 */
export default async function abandonedCartReminderJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const result = await runAbandonedCartReminder(container)

    if (result.sent > 0) {
      logger.info(
        `[email-notification] Job pengingat belum checkout selesai: ${result.sent} terkirim, ${result.skipped} dilewati.`
      )
    }
  } catch (error) {
    logger.warn(
      `[email-notification] Job pengingat belum checkout gagal: ${
        (error as Error)?.message
      }`
    )
  }
}

export const config = {
  name: "abandoned-cart-reminder",
  schedule: "*/15 * * * *",
}
