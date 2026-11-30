import { existsSync } from "fs"
import { dirname, resolve } from "path"

import { loadEnv } from "@medusajs/framework/utils"

export const XENDIT_ENV_KEYS = [
  "XENDIT_SECRET_KEY",
  "XENDIT_WEBHOOK_TOKEN",
  "XENDIT_CURRENCY",
  "XENDIT_REQUEST_TIMEOUT_MS",
  "XENDIT_SUCCESS_URL",
  "XENDIT_FAILURE_URL",
  "XENDIT_STORE_URL",
] as const

export type XenditEnvKey = (typeof XENDIT_ENV_KEYS)[number]

const ENV_FILE = ".env"

const normalize = (value: unknown): string | undefined => {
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

export const normalizeEnvValue = normalize

export const readEnv = (key: string): string | undefined =>
  normalize(process.env[key])

const candidateDirs = (): string[] => {
  const cwd = process.cwd()

  const dirs = new Set<string>([
    cwd,
    resolve(cwd, "my-store-backend"),
    resolve(cwd, "my-store-backend/apps/backend"),
    resolve(cwd, "apps/backend"),
  ])

  if (existsSync(resolve(cwd, "medusa-config.ts"))) {
    dirs.add(resolve(cwd, ".."))
    dirs.add(resolve(cwd, "../.."))
  }

  return [...dirs]
}

let loadedEnvFiles: string[] | null = null

export const ensureXenditEnv = (): string[] => {
  if (loadedEnvFiles) {
    return loadedEnvFiles
  }

  const files = candidateDirs()
    .map((dir) => resolve(dir, ENV_FILE))
    .filter((file) => existsSync(file))

  for (const key of XENDIT_ENV_KEYS) {
    const value = process.env[key]
    if (value !== undefined && !normalize(value)) {
      delete process.env[key]
    }
  }

  for (const file of files) {
    loadEnv(process.env.NODE_ENV || "development", dirname(file))
  }

  loadedEnvFiles = files
  return files
}

export const isXenditSecretKeyConfigured = (
  options?: { secretKey?: string }
): boolean => Boolean(readEnv("XENDIT_SECRET_KEY") ?? normalize(options?.secretKey))

export type XenditEnvStatus = {
  secretKey: "set" | "missing"
  webhookToken: "set" | "missing"
  currency: string
}

export const describeXenditEnv = (options?: {
  secretKey?: string
  webhookToken?: string
  currency?: string
}): string => {
  const status: XenditEnvStatus = {
    secretKey:
      readEnv("XENDIT_SECRET_KEY") ?? normalize(options?.secretKey)
        ? "set"
        : "missing",
    webhookToken:
      readEnv("XENDIT_WEBHOOK_TOKEN") ?? normalize(options?.webhookToken)
        ? "set"
        : "missing",
    currency:
      (readEnv("XENDIT_CURRENCY") ?? normalize(options?.currency))?.toUpperCase() ??
      "IDR",
  }

  return `XENDIT_SECRET_KEY=${status.secretKey} XENDIT_WEBHOOK_TOKEN=${status.webhookToken} XENDIT_CURRENCY=${status.currency}`
}
