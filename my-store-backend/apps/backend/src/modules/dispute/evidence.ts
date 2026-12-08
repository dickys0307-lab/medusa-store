import { promises as fs } from "fs"
import path from "path"

/**
 * Evidence (photo / video) handling for customer disputes.
 *
 * Files arrive from the storefront as base64 data URLs inside the JSON body
 * (see the `bodyParser.sizeLimit` config in `src/api/middlewares.ts`) and are
 * persisted under `<backend>/static/disputes/...`, which Medusa already serves
 * publicly at `/static`. Only the resulting relative URL is stored on the
 * dispute record, never the raw base64.
 */

export const EVIDENCE_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]

export const EVIDENCE_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
]

export const ALLOWED_EVIDENCE_TYPES = [
  ...EVIDENCE_IMAGE_TYPES,
  ...EVIDENCE_VIDEO_TYPES,
]

const DEFAULT_MAX_MB = 8
const DEFAULT_MAX_FILES = 6

export type EvidenceInput = {
  filename?: string
  mime_type?: string
  data_url?: string
}

export type StoredEvidence = {
  url: string
  filename: string
  mime_type: string
  size: number
  uploaded_at: string
}

export const getEvidenceMaxBytes = (): number => {
  const mb = Number(process.env.DISPUTE_EVIDENCE_MAX_MB)
  const value = Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_MB
  return value * 1024 * 1024
}

export const getEvidenceMaxFiles = (): number => {
  const raw = Number(process.env.DISPUTE_EVIDENCE_MAX_FILES)
  const value = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_MAX_FILES
  return Math.min(value, 10)
}

const DATA_URL_PATTERN = /^data:([^;,]+)?(;base64)?,(.*)$/s

const extensionFor = (mime: string): string => {
  switch (mime) {
    case "image/png":
      return ".png"
    case "image/webp":
      return ".webp"
    case "image/gif":
      return ".gif"
    case "video/mp4":
      return ".mp4"
    case "video/quicktime":
      return ".mov"
    case "video/webm":
      return ".webm"
    case "image/jpeg":
    default:
      return ".jpg"
  }
}

const getBaseDir = (): string =>
  (process.env.DISPUTE_EVIDENCE_DIR ?? path.join(process.cwd(), "static")).trim()

export const validateEvidence = (
  files: EvidenceInput[]
): { ok: true } | { ok: false; message: string } => {
  if (!files.length) {
    return { ok: true }
  }

  const maxFiles = getEvidenceMaxFiles()
  if (files.length > maxFiles) {
    return { ok: false, message: `Maksimal ${maxFiles} file bukti yang diizinkan.` }
  }

  const maxBytes = getEvidenceMaxBytes()
  const maxMb = Math.round(maxBytes / 1024 / 1024)

  for (const file of files) {
    const match = DATA_URL_PATTERN.exec(file.data_url ?? "")
    if (!match) {
      return { ok: false, message: "Format bukti tidak valid." }
    }

    const mime = (file.mime_type || match[1] || "").toLowerCase().split(";")[0]
    if (!ALLOWED_EVIDENCE_TYPES.includes(mime)) {
      return {
        ok: false,
        message: `Tipe file ${mime || "tidak dikenal"} tidak diizinkan. Gunakan JPG, PNG, WEBP, GIF, MP4, MOV, atau WEBM.`,
      }
    }

    if (!match[2]) {
      return { ok: false, message: "Bukti harus dikirim dalam format base64." }
    }

    const size = Buffer.byteLength(match[3], "base64")
    if (size > maxBytes) {
      return {
        ok: false,
        message: `Ukuran file melebihi batas ${maxMb}MB.`,
      }
    }
  }

  return { ok: true }
}

export const saveDisputeEvidence = async (
  orderId: string,
  disputeId: string,
  files: EvidenceInput[]
): Promise<StoredEvidence[]> => {
  if (!files.length) {
    return []
  }

  const dir = path.join(getBaseDir(), "disputes", orderId, disputeId)
  await fs.mkdir(dir, { recursive: true })

  const stored: StoredEvidence[] = []
  let index = 0

  for (const file of files) {
    const match = DATA_URL_PATTERN.exec(file.data_url ?? "")
    if (!match) {
      continue
    }

    const mime = (file.mime_type || match[1] || "image/jpeg")
      .toLowerCase()
      .split(";")[0]
    const buffer = Buffer.from(match[3], "base64")
    const safeName = `evidence-${Date.now()}-${index}${extensionFor(mime)}`

    await fs.writeFile(path.join(dir, safeName), buffer)

    stored.push({
      url: `/static/disputes/${orderId}/${disputeId}/${safeName}`,
      filename: (file.filename ?? safeName).slice(0, 200),
      mime_type: mime,
      size: buffer.length,
      uploaded_at: new Date().toISOString(),
    })

    index++
  }

  return stored
}
