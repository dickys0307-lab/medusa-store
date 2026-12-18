import { existsSync, readFileSync } from "fs"
import { resolve } from "path"

import nodemailer from "nodemailer"

export type EmailConfig = {
  host: string
  port: number
  user: string
  pass: string
  from: string
}

export const EMAIL_ENV_KEYS = [
  "EMAIL_HOST",
  "EMAIL_PORT",
  "EMAIL_USER",
  "EMAIL_PASS",
  "EMAIL_FROM",
] as const

/**
 * Trims whitespace, removes a UTF-8 BOM and unwraps matching quotes. Blank
 * values are treated as "not set".
 */
const normalizeEnvValue = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined
  }

  let normalized = value.replace(/^\uFEFF/, "").trim()

  if (normalized.length >= 2) {
    const first = normalized[0]
    const last = normalized[normalized.length - 1]

    if (
      (first === '"' && last === '"') ||
      (first === "'" && last === "'")
    ) {
      normalized = normalized.slice(1, -1).trim()
    }
  }

  return normalized.length > 0 ? normalized : undefined
}

const candidateEnvDirs = (): string[] => {
  const cwd = process.cwd()

  const dirs = new Set<string>([
    cwd,
    // Running from the monorepo root.
    resolve(cwd, "my-store-backend"),
    resolve(cwd, "my-store-backend/apps/backend"),
    // Running from the backend workspace root.
    resolve(cwd, "apps/backend"),
  ])

  // Running from apps/backend (the normal `medusa develop` cwd).
  if (existsSync(resolve(cwd, "medusa-config.ts"))) {
    dirs.add(resolve(cwd, ".."))
    dirs.add(resolve(cwd, "../.."))
  }

  // Running from a built server (`.medusa/server/...`) or a `ts-node` entry
  // point: walk up from the module directory so the project `.env` is found.
  if (typeof __dirname === "string") {
    let dir = __dirname
    for (let i = 0; i < 6; i++) {
      dirs.add(dir)
      dir = resolve(dir, "..")
    }
  }

  return [...dirs]
}

export const getEmailEnvFiles = (): string[] =>
  candidateEnvDirs()
    .map((dir) => resolve(dir, ".env"))
    .filter((file) => existsSync(file))

/**
 * Minimal `.env` parser used as a self-healing fallback. Unlike Medusa's
 * `loadEnv`, it is re-run on every check so the mailer recovers even when
 * `process.env` was populated before the Medusa bootstrap or when the `.env`
 * file is edited while the server is already running.
 */
const parseEnvFile = (file: string): Record<string, string> => {
  const result: Record<string, string> = {}

  let contents = ""
  try {
    contents = readFileSync(file, "utf8")
  } catch {
    return result
  }

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) {
      continue
    }

    const withoutExport = line.startsWith("export ")
      ? line.slice("export ".length).trim()
      : line

    const separator = withoutExport.indexOf("=")
    if (separator === -1) {
      continue
    }

    const key = withoutExport.slice(0, separator).trim()
    if (!key) {
      continue
    }

    const value = normalizeEnvValue(withoutExport.slice(separator + 1))
    if (value !== undefined) {
      result[key] = value
    }
  }

  return result
}

/**
 * Syncs the email/SMTP env vars from the project `.env` files into
 * `process.env`. It never caches the outcome and treats the `.env` file as
 * authoritative for `EMAIL_*` keys on every call. Medusa's `loadEnv` only fills
 * values that are not set yet, so editing `.env` while the backend runs leaves
 * the process stuck on the previous (stale) credential until a restart - this
 * function removes that trap.
 */
export const ensureEmailEnv = (): string[] => {
  const files = getEmailEnvFiles()

  for (const file of files) {
    const parsed = parseEnvFile(file)

    for (const key of EMAIL_ENV_KEYS) {
      const value = parsed[key]
      if (value === undefined) {
        continue
      }

      if (normalizeEnvValue(process.env[key]) !== value) {
        process.env[key] = value
      }
    }
  }

  return files
}

const readEmailEnv = (key: (typeof EMAIL_ENV_KEYS)[number]): string | undefined =>
  normalizeEnvValue(process.env[key])

export function getEmailConfig(): EmailConfig {
  const files = ensureEmailEnv()

  const host = (readEmailEnv("EMAIL_HOST") ?? "").trim()
  const portNumber = Number(readEmailEnv("EMAIL_PORT") ?? "587")
  const port = Number.isFinite(portNumber) && portNumber > 0 ? portNumber : 587
  // Hidden whitespace/newlines in credentials are the most common cause of
  // SMTP 535 BadCredentials, so both values are trimmed explicitly.
  const user = (readEmailEnv("EMAIL_USER") ?? "").trim()
  const rawPass = (readEmailEnv("EMAIL_PASS") ?? "").trim()
  const isGmail = /gmail\.com$/i.test(host.toLowerCase())
  // Google displays app passwords in 4-character groups. The spaces are only
  // formatting and must be stripped before they are used for SMTP auth.
  const pass = isGmail ? rawPass.replace(/\s+/g, "") : rawPass
  const from = (readEmailEnv("EMAIL_FROM") || user || "no-reply@example.com").trim()

  if (!host || !user || !pass) {
    const missing = [
      !host && "EMAIL_HOST",
      !user && "EMAIL_USER",
      !pass && "EMAIL_PASS",
    ]
      .filter(Boolean)
      .join(", ")

    const locations =
      files.length > 0 ? files.join(", ") : "file .env tidak ditemukan"

    throw new Error(
      `Konfigurasi email belum lengkap. Variabel belum terisi: ${missing}. Periksa ${locations}.`
    )
  }

  // A Google App Password is always exactly 16 characters. A mismatch almost
  // always means Google will reply "535 BadCredentials". This is a warning, not
  // a blocker: the send attempt still runs so the real SMTP error is surfaced.
  if (isGmail && pass.length !== 16) {
    console.warn(
      `[email-otp] Peringatan: EMAIL_PASS Gmail terbaca ${pass.length} karakter, seharusnya tepat 16. ` +
        `Jika muncul "535 BadCredentials", buat App Password baru di https://myaccount.google.com/apppasswords.`
    )
  }

  return { host, port, user, pass, from }
}

export type OtpDeliveryResult = {
  delivered: boolean
  error?: string
}

const describeSmtpError = (error: any): string => {
  const base = error?.message || "Pengiriman email gagal."
  const code = error?.code ? `${error.code}` : ""
  const response = error?.response ? `${error.response}` : ""
  const detail = [code, response].filter(Boolean).join(" | ")
  const message = detail ? `${base} (${detail})` : base

  // Gmail rejects weak/revoked credentials with 535 BadCredentials. Surface an
  // explicit, actionable hint instead of leaving the operator with the raw SMTP
  // text - this is by far the most common local setup failure.
  if (/535|BadCredentials|Username and Password not accepted/i.test(message)) {
    return `${message} — Periksa EMAIL_USER & EMAIL_PASS: gunakan Google App Password 16 karakter (wajib 2FA aktif) dari https://myaccount.google.com/apppasswords, isi tanpa spasi, lalu simpan ulang .env.`
  }

  return message
}

/**
 * Serializes a Nodemailer/SMTP error for the terminal. Passing
 * `Object.getOwnPropertyNames(error)` as the replacer whitelists the otherwise
 * non-enumerable `message`/`stack` fields, which a plain `JSON.stringify` would
 * drop (turning the whole error into `{}`).
 */
const stringifySmtpError = (error: any): string => {
  try {
    return JSON.stringify(error, Object.getOwnPropertyNames(error), 2)
  } catch {
    return String(error)
  }
}

/**
 * Prints the raw OTP to the backend terminal so registration/testing can
 * continue even when SMTP is unavailable. The raw code is only exposed
 * outside production (or when EMAIL_OTP_CONSOLE_FALLBACK=true).
 */
const logOtpFallback = (to: string, otp: string, reason: string) => {
  const exposeOtp =
    process.env.NODE_ENV !== "production" ||
    normalizeEnvValue(process.env.EMAIL_OTP_CONSOLE_FALLBACK) === "true"

  console.log("")
  console.log("========== EMAIL OTP FALLBACK ==========")
  console.log(`Tujuan : ${to}`)
  if (exposeOtp) {
    console.log(`OTP    : ${otp}`)
  } else {
    console.log("OTP    : (disembunyikan di production)")
  }
  console.log(`Alasan : ${reason}`)
  console.log(
    exposeOtp
      ? "Email gagal terkirim. Gunakan kode OTP di atas untuk verifikasi."
      : "Email gagal terkirim. Periksa konfigurasi SMTP atau aktifkan EMAIL_OTP_CONSOLE_FALLBACK."
  )
  console.log("========================================")
  console.log("")
}

/**
 * Builds the Nodemailer transporter from a resolved config. Centralised so the
 * boot-time verify() and the actual OTP send share exactly the same options.
 */
const createEmailTransporter = (cfg: EmailConfig) =>
  nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    // Port 465 uses implicit TLS, port 587 upgrades with STARTTLS.
    secure: cfg.port === 465,
    requireTLS: cfg.port === 587,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    tls: {
      minVersion: "TLSv1.2",
      servername: cfg.host,
      // Accept the local/self-signed certificates that development machines
      // and corporate proxies sometimes inject into the TLS chain.
      rejectUnauthorized: false,
    },
  })

/**
 * Self-test of the SMTP connection + credentials. Intended to run once when the
 * backend boots so a bad host/port/password is reported up front instead of
 * silently falling back to the terminal OTP on the first signup. Never throws.
 */
export async function verifyEmailTransport(): Promise<OtpDeliveryResult> {
  let cfg: EmailConfig
  try {
    cfg = getEmailConfig()
  } catch (error: any) {
    console.error("CRITICAL SMTP ERROR:", stringifySmtpError(error))
    return {
      delivered: false,
      error: error?.message || "Konfigurasi email tidak lengkap.",
    }
  }

  try {
    const transporter = createEmailTransporter(cfg)
    await transporter.verify()
    console.log(
      `[email-otp] SMTP verify OK: ${cfg.host}:${cfg.port} (secure=${
        cfg.port === 465
      }, user=${cfg.user})`
    )
    return { delivered: true }
  } catch (error: any) {
    console.error("CRITICAL SMTP ERROR:", stringifySmtpError(error))
    return { delivered: false, error: describeSmtpError(error) }
  }
}

/**
 * Sends the OTP email. Never throws: on any failure (config or SMTP) the raw
 * OTP is printed to the terminal and a result object is returned so the signup
 * flow is never blocked by a broken mailer.
 */
export async function sendOtpEmail(
  to: string,
  otp: string
): Promise<OtpDeliveryResult> {
  let cfg: EmailConfig
  try {
    cfg = getEmailConfig()
  } catch (error: any) {
    console.error("CRITICAL SMTP ERROR:", stringifySmtpError(error))
    const reason = error?.message || "Konfigurasi email tidak lengkap."
    logOtpFallback(to, otp, reason)
    return { delivered: false, error: reason }
  }

  const transporter = createEmailTransporter(cfg)

  const subject = "Kode Verifikasi OTP Pendaftaran"
  const text = `Kode OTP Anda adalah: ${otp}. Kode ini berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.`
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111">
      <h2 style="margin-bottom:8px">Verifikasi Akun Anda</h2>
      <p>Gunakan kode OTP berikut untuk menyelesaikan pendaftaran akun:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0;color:#0F3B59">${otp}</div>
      <p>Kode ini berlaku selama <strong>10 menit</strong>.</p>
      <p style="color:#666;font-size:13px">Jika Anda tidak merasa melakukan pendaftaran, abaikan email ini.</p>
    </div>
  `

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text,
      html,
    })
    console.log(
      `[email-otp] OTP terkirim ke ${to} (messageId: ${info?.messageId || "-"})`
    )
    return { delivered: true }
  } catch (error: any) {
    // Print the raw Nodemailer error first so the exact SMTP rejection
    // (auth code, response text, socket error) is visible in the terminal.
    console.error("CRITICAL SMTP ERROR:", stringifySmtpError(error))
    const reason = describeSmtpError(error)
    logOtpFallback(to, otp, reason)
    return { delivered: false, error: reason }
  }
}

export type SendHtmlEmailInput = {
  to: string
  subject: string
  html: string
  text?: string
  replyTo?: string
}

export type SendHtmlEmailResult = {
  delivered: boolean
  messageId?: string
  error?: string
}

/**
 * Prints a compact, human-readable copy of an outbound notification to the
 * backend terminal so the order/payment/refund/return flows can still be
 * verified locally when SMTP is unavailable (mirrors the OTP fallback).
 */
const logEmailFallback = (
  to: string,
  subject: string,
  reason: string,
  text?: string
) => {
  console.log("")
  console.log("========== EMAIL NOTIFICATION FALLBACK ==========")
  console.log(`Tujuan : ${to}`)
  console.log(`Subjek : ${subject}`)
  if (text) {
    console.log("Isi    :")
    console.log(text)
  }
  console.log(`Alasan : ${reason}`)
  console.log("=================================================")
  console.log("")
}

/**
 * Generic HTML email sender used by the automatic notifications (order placed,
 * payment captured, abandoned cart). Reuses the exact same SMTP transport as
 * the OTP mailer and never throws: on any failure the content is printed to the
 * terminal and a result object is returned so the caller is never blocked.
 *
 * Importantly this reads `getEmailConfig()` on every call, so it inherits the
 * self-healing `.env` reload and never touches the SMTP credentials.
 */
export async function sendHtmlEmail(
  input: SendHtmlEmailInput
): Promise<SendHtmlEmailResult> {
  let cfg: EmailConfig
  try {
    cfg = getEmailConfig()
  } catch (error: any) {
    console.error("CRITICAL SMTP ERROR:", stringifySmtpError(error))
    const reason = error?.message || "Konfigurasi email tidak lengkap."
    logEmailFallback(input.to, input.subject, reason, input.text)
    return { delivered: false, error: reason }
  }

  const transporter = createEmailTransporter(cfg)

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to: input.to,
      subject: input.subject,
      text: input.text ?? "",
      html: input.html,
      replyTo: input.replyTo,
    })
    console.log(
      `[email-notification] "${input.subject}" terkirim ke ${input.to} (messageId: ${
        info?.messageId || "-"
      })`
    )
    return { delivered: true, messageId: info?.messageId }
  } catch (error: any) {
    // Print the raw Nodemailer error first so the exact SMTP rejection
    // (auth code, response text, socket error) is visible in the terminal.
    console.error("CRITICAL SMTP ERROR:", stringifySmtpError(error))
    const reason = describeSmtpError(error)
    logEmailFallback(input.to, input.subject, reason, input.text)
    return { delivered: false, error: reason }
  }
}
