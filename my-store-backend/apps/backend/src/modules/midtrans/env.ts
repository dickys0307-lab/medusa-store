import { existsSync } from "fs"
import { dirname, resolve } from "path"

import { loadEnv } from "@medusajs/framework/utils"

export const MIDTRANS_ENV_KEYS = [
  "MIDTRANS_SERVER_KEY",
  "MIDTRANS_CLIENT_KEY",
  "MIDTRANS_SANDBOX",
  "MIDTRANS_REQUEST_TIMEOUT_MS",
] as const

export type MidtransEnvKey = (typeof MIDTRANS_ENV_KEYS)[number]

const ENV_FILE = ".env"

/**
 * Normalizes an env value: trims whitespace, removes a UTF-8 BOM and unwraps
 * matching single/double quotes. Blank values are treated as "not set".
 */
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

  return [...dirs]
}

export const getMidtransEnvFiles = (): string[] =>
  candidateDirs()
    .map((dir) => resolve(dir, ENV_FILE))
    .filter((file) => existsSync(file))

let loadedEnvFiles: string[] | null = null

/**
 * Ensures the Midtrans env vars are loaded from every plausible project .env
 * file. `loadEnv` is safe to call multiple times and never overwrites values
 * that are already set.
 *
 * Empty values inherited from the shell are removed first, because dotenv does
 * not overwrite existing keys even when they are empty strings.
 */
export const ensureMidtransEnv = (): string[] => {
  if (loadedEnvFiles) {
    return loadedEnvFiles
  }

  const files = getMidtransEnvFiles()

  for (const key of MIDTRANS_ENV_KEYS) {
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

export type MidtransEnvStatus = {
  key: MidtransEnvKey
  present: boolean
  empty: boolean
  length: number
}

export const getEnvStatus = (key: MidtransEnvKey): MidtransEnvStatus => {
  const raw = process.env[key]
  const normalized = normalize(raw)

  return {
    key,
    present: raw !== undefined,
    empty: raw !== undefined && !normalized,
    length: normalized?.length ?? 0,
  }
}

const formatStatus = (status: MidtransEnvStatus): string => {
  if (!status.present) {
    return `${status.key}=missing`
  }

  if (status.empty) {
    return `${status.key}=empty`
  }

  return `${status.key}=set (len=${status.length})`
}

/**
 * Builds a diagnostics string that never includes the actual secret values.
 */
export const describeMidtransEnv = (options?: {
  serverKey?: string
  clientKey?: string
}): string => {
  const files = ensureMidtransEnv()
  const optionServerKey = normalize(options?.serverKey)
  const optionClientKey = normalize(options?.clientKey)

  const parts = [
    `env files: ${files.length > 0 ? files.join(", ") : "none found"}`,
    ...MIDTRANS_ENV_KEYS.map((key) => formatStatus(getEnvStatus(key))),
    `provider options: MIDTRANS_SERVER_KEY=${
      optionServerKey ? `set (len=${optionServerKey.length})` : "missing"
    }, MIDTRANS_CLIENT_KEY=${
      optionClientKey ? `set (len=${optionClientKey.length})` : "missing"
    }`,
  ]

  return parts.join(" | ")
}

export const isMidtransServerKeyConfigured = (options?: {
  serverKey?: string
}): boolean =>
  Boolean(normalize(options?.serverKey) ?? readEnv("MIDTRANS_SERVER_KEY"))
