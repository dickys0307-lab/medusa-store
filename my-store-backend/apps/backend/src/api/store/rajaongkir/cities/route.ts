import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { formatZodError, getCities, toHttpError } from "../../../../lib/rajaongkir"

const querySchema = z.object({
  province: z
    .string()
    .trim()
    .regex(/^\d{1,10}$/, "Province harus berupa ID numerik.")
    .optional(),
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
    const cities = await getCities(parsed.data.province)

    return res.json({ cities })
  } catch (error: unknown) {
    const mapped = toHttpError(error)

    return res.status(mapped.status).json(mapped.body)
  }
}
