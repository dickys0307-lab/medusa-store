import { Module } from "@medusajs/framework/utils"
import { verifyEmailTransport } from "../../lib/mailer"
import EmailOtpModuleService from "./service"

export const EMAIL_OTP_MODULE = "emailOtp"

// Runs once when the backend boots so a broken SMTP setup (wrong host/port or
// an invalid Gmail App Password) is reported immediately in the terminal
// instead of silently falling back on the first signup. Never throws.
const emailTransportSelfTestLoader = async () => {
  const result = await verifyEmailTransport()
  if (!result.delivered) {
    console.error(
      `[email-otp] SMTP self-test GAGAL: ${result.error}. Email OTP akan memakai fallback terminal sampai konfigurasi diperbaiki.`
    )
  }
}

export default Module(EMAIL_OTP_MODULE, {
  service: EmailOtpModuleService,
  loaders: [emailTransportSelfTestLoader],
})
