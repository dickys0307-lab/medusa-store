import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { EMAIL_OTP_MODULE } from "../../../modules/email-otp"
import type EmailOtpModuleService from "../../../modules/email-otp/service"

// Optional helper: check if email is verified (used by frontend before completing signup)
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const email = (req.query?.email || "").toString().trim().toLowerCase()
  if (!email) {
    return res.status(400).json({ message: "Email wajib diisi." })
  }
  try {
    const otpService = req.scope.resolve<EmailOtpModuleService>(EMAIL_OTP_MODULE)
    const verified = await otpService.isVerified(email)
    return res.json({ email, verified })
  } catch (e: any) {
    return res.status(500).json({ message: e?.message || "Gagal memeriksa status verifikasi." })
  }
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Record<string, any>
  const email = (body.email || "").toString().trim().toLowerCase()
  if (!email) {
    return res.status(400).json({ message: "Email wajib diisi." })
  }
  try {
    const otpService = req.scope.resolve<EmailOtpModuleService>(EMAIL_OTP_MODULE)
    const verified = await otpService.isVerified(email)
    if (!verified) {
      return res.status(400).json({ message: "Email belum terverifikasi." })
    }
    await otpService.consume(email)
    return res.json({ success: true, message: "Verifikasi dikonfirmasi." })
  } catch (e: any) {
    return res.status(500).json({ message: e?.message || "Gagal mengonfirmasi verifikasi." })
  }
}
