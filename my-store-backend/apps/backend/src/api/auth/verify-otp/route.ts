import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { EMAIL_OTP_MODULE } from "../../../modules/email-otp"
import type EmailOtpModuleService from "../../../modules/email-otp/service"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Record<string, any>
  const email = (body.email || "").toString().trim().toLowerCase()
  const otp = (body.otp || "").toString().replace(/\D/g, "").slice(0, 6)

  if (!email || !otp) {
    return res.status(400).json({ message: "Email dan kode OTP wajib diisi." })
  }

  if (otp.length !== 6) {
    return res.status(400).json({ message: "Kode OTP harus terdiri dari 6 digit." })
  }

  try {
    const otpService = req.scope.resolve<EmailOtpModuleService>(EMAIL_OTP_MODULE)
    const result = await otpService.verifyOtp(email, otp)
    return res.json({
      success: true,
      verified: true,
      alreadyVerified: result.alreadyVerified,
      email,
      message: "Email berhasil diverifikasi. Silakan selesaikan pendaftaran.",
    })
  } catch (e: any) {
    return res.status(400).json({ message: e?.message || "Verifikasi OTP gagal." })
  }
}
