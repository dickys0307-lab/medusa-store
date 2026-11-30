import crypto from "crypto"
import { MedusaService } from "@medusajs/framework/utils"
import PendingRegistration from "./models/pending-registration"
import { sendOtpEmail, type OtpDeliveryResult } from "../../lib/mailer"

type UpsertRegistrationInput = {
  email: string
  first_name?: string
  last_name?: string
  phone?: string
}

class EmailOtpModuleService extends MedusaService({
  PendingRegistration,
}) {
  private otpTtlMinutes = 10
  private maxAttempts = 5

  async generateOtp(): Promise<string> {
    return Math.floor(100000 + Math.random() * 900000).toString()
  }

  async hashOtp(otp: string, email: string): Promise<string> {
    return crypto
      .createHash("sha256")
      .update(`${email}:${otp}`)
      .digest("hex")
  }

  private otpMatches(expected: string, stored: string): boolean {
    const expectedBuffer = Buffer.from(expected, "hex")
    const storedBuffer = Buffer.from(stored, "hex")

    if (expectedBuffer.length !== storedBuffer.length) {
      return false
    }

    return crypto.timingSafeEqual(expectedBuffer, storedBuffer)
  }

  private async sendEmail(email: string, otp: string): Promise<OtpDeliveryResult> {
    // `sendOtpEmail` never throws: it logs the raw OTP to the terminal as a
    // development fallback and reports whether the email was delivered.
    return sendOtpEmail(email, otp)
  }

  async upsertPendingAndSendOtp(input: UpsertRegistrationInput) {
    const email = input.email.toLowerCase().trim()
    const otp = await this.generateOtp()
    const otp_hash = await this.hashOtp(otp, email)
    const expires_at = new Date(Date.now() + this.otpTtlMinutes * 60 * 1000)

    const existing = await this.listPendingRegistrations({ email }, { take: 1 })
    const payload = {
      email,
      first_name: input.first_name || null,
      last_name: input.last_name || null,
      phone: input.phone || null,
      otp_hash,
      expires_at,
      is_verified: false,
      attempts: 0,
    }

    if (existing?.length) {
      await this.updatePendingRegistrations({ id: existing[0].id, ...payload })
    } else {
      await this.createPendingRegistrations(payload)
    }

    const delivery = await this.sendEmail(email, otp)
    return {
      email,
      expires_at,
      delivered: delivery.delivered,
      deliveryError: delivery.error,
    }
  }

  async resendOtp(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim()
    const existing = await this.listPendingRegistrations({ email }, { take: 1 })
    if (!existing?.length) {
      throw new Error("Pendaftaran tidak ditemukan. Silakan daftar ulang.")
    }
    if (existing[0].is_verified) {
      throw new Error("Akun sudah terverifikasi. Silakan login.")
    }

    const otp = await this.generateOtp()
    const otp_hash = await this.hashOtp(otp, email)
    const expires_at = new Date(Date.now() + this.otpTtlMinutes * 60 * 1000)

    await this.updatePendingRegistrations({
      id: existing[0].id,
      otp_hash,
      expires_at,
      attempts: 0,
    })

    const delivery = await this.sendEmail(email, otp)
    return {
      email,
      expires_at,
      delivered: delivery.delivered,
      deliveryError: delivery.error,
    }
  }

  async verifyOtp(emailRaw: string, otpRaw: string) {
    const email = emailRaw.toLowerCase().trim()
    const otp = (otpRaw || "").replace(/\D/g, "").slice(0, 6)

    if (otp.length !== 6) {
      throw new Error("Kode OTP harus terdiri dari 6 digit.")
    }

    const records = await this.listPendingRegistrations({ email }, { take: 1 })
    if (!records?.length) {
      throw new Error("Pendaftaran tidak ditemukan. Silakan daftar ulang.")
    }
    const record = records[0]

    if (record.is_verified) {
      return { alreadyVerified: true }
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      throw new Error("Kode OTP telah kedaluwarsa. Silakan kirim ulang OTP.")
    }

    if ((record.attempts || 0) >= this.maxAttempts) {
      throw new Error("Terlalu banyak percobaan. Silakan kirim ulang OTP.")
    }

    const expected = await this.hashOtp(otp, email)
    if (!this.otpMatches(expected, record.otp_hash)) {
      await this.updatePendingRegistrations({
        id: record.id,
        attempts: (record.attempts || 0) + 1,
      })
      throw new Error("Kode OTP tidak valid.")
    }

    await this.updatePendingRegistrations({
      id: record.id,
      is_verified: true,
      attempts: 0,
    })

    return { alreadyVerified: false }
  }

  async isVerified(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim()
    const records = await this.listPendingRegistrations({ email }, { take: 1 })
    return !!records?.length && !!records[0].is_verified
  }

  async consume(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim()
    const records = await this.listPendingRegistrations({ email }, { take: 1 })
    if (records?.length) {
      await this.deletePendingRegistrations(records[0].id)
    }
  }
}

export default EmailOtpModuleService
