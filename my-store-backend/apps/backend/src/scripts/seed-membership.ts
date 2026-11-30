/**
 * Seeds the default Norda VIP plan (Rp 29.000 / 30 hari) with its bundled
 * vouchers. Idempotent: re-running is a no-op once a plan exists.
 *
 *   npx medusa exec ./src/scripts/seed-membership.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ensureDefaultPlan } from "../modules/membership/activation"

export default async function seedMembership({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const plan = await ensureDefaultPlan(container)

  if (plan) {
    logger.info(`[membership] Default VIP plan ready: ${plan.name} (${plan.id})`)
  }
}
