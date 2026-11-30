import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { EMAIL_OTP_MODULE } from "../../../modules/email-otp"
import type EmailOtpModuleService from "../../../modules/email-otp/service"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const OTP_FALLBACK_MESSAGE =
  "Kode OTP sudah dibuat, tetapi email gagal terkirim. Silakan periksa terminal backend (mode pengembangan) untuk melihat kode OTP, lalu lanjutkan verifikasi."

const buildDeliveryMessage = (
  result: { delivered: boolean; deliveryError?: string },
  successMessage: string
) => (result.delivered ? successMessage : OTP_FALLBACK_MESSAGE)

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Record<string, any>
  const email = (body.email || "").toString().trim().toLowerCase()
  const password = body.password ? body.password.toString() : ""
  const first_name = (body.first_name || "").toString().trim()
  const last_name = (body.last_name || "").toString().trim()
  const phone = body.phone ? body.phone.toString().trim() : undefined
  const resend = !!body.resend

  if (!email) {
    return res.status(400).json({ message: "Email wajib diisi." })
  }

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ message: "Alamat email tidak valid." })
  }

  try {
    const otpService = req.scope.resolve<EmailOtpModuleService>(EMAIL_OTP_MODULE)

    if (resend || !password) {
      const result = await otpService.resendOtp(email)
      return res.json({
        success: true,
        emailSent: result.delivered,
        warning: result.delivered ? undefined : result.deliveryError,
        message: buildDeliveryMessage(
          result,
          "Kode OTP baru telah dikirim ke email Anda."
        ),
        email: result.email,
        expires_at: result.expires_at,
      })
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password minimal 8 karakter." })
    }

    const customerModule = req.scope.resolve(Modules.CUSTOMER) as any
    const existing = await customerModule
      .listCustomers({ email }, { take: 1 })
      .catch(() => [])
    if (existing?.length) {
      return res
        .status(400)
        .json({ message: "Email sudah terdaftar. Silakan login." })
    }

    const result = await otpService.upsertPendingAndSendOtp({
      email,
      first_name,
      last_name,
      phone,
    })

    return res.json({
      success: true,
      emailSent: result.delivered,
      warning: result.delivered ? undefined : result.deliveryError,
      message: buildDeliveryMessage(
        result,
        "Kode OTP telah dikirim ke email Anda."
      ),
      email: result.email,
      expires_at: result.expires_at,
    })
  } catch (e: any) {
    const message = e?.message || "Gagal mengirim OTP."
    const lower = message.toLowerCase()
    const code = `${e?.code || ""}`.toUpperCase()
    const isConfigError = lower.includes("konfigurasi email")
    const isSmtpError =
      lower.includes("email otp") ||
      lower.includes("smtp") ||
      lower.includes("eauthentication") ||
      lower.includes("econnection") ||
      ["EAUTH", "ECONNECTION", "ETIMEDOUT", "EENVELOPE", "ESOCKET"].includes(code)
    const status = isConfigError ? 500 : isSmtpError ? 502 : 400
    return res.status(status).json({ message })
  }
}
