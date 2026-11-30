import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { formatZodError, getDistricts, toHttpError } from "../../../../lib/rajaongkir"

const querySchema = z.object({
  city: z.string().trim().regex(/^\d{1,10}$/, "City wajib berupa ID numerik."),
})

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const parsed = querySchema.safeParse(req.query ?? {})
  if (!parsed.success) {
    return res.status(400).json({
      code: "invalid_argument",
      message: formatZodError(parsed.error),
    })
  }

  try {
    const districts = await getDistricts(parsed.data.city)

    return res.json({ districts })
  } catch (error: unknown) {
    const mapped = toHttpError(error)

    return res.status(mapped.status).json(mapped.body)
  }
}
