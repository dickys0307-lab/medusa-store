import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getEmailConfig, verifyEmailTransport } from "../../../../lib/mailer"

/**
 * GET /admin/email-notifications/smtp-check
 *
 * Runs a live SMTP handshake + credential check using the current `EMAIL_*`
 * values (self-healing `.env` reload included) so an admin can confirm the
 * mailer works straight from the dashboard. The password is never returned.
 */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  let config: {
    host: string
    port: number
    user: string
    from: string
  } | null = null

  try {
    const cfg = getEmailConfig()
    config = { host: cfg.host, port: cfg.port, user: cfg.user, from: cfg.from }
  } catch {
    // Config is incomplete - verifyEmailTransport() below reports the reason.
  }

  const result = await verifyEmailTransport()

  res.json({
    ok: result.delivered,
    error: result.error ?? null,
    config,
  })
}
