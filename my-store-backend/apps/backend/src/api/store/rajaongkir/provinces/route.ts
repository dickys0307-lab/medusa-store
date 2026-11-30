import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getProvinces, toHttpError } from "../../../../lib/rajaongkir"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const provinces = await getProvinces()

    return res.json({ provinces })
  } catch (error: unknown) {
    const mapped = toHttpError(error)

    return res.status(mapped.status).json(mapped.body)
  }
}
