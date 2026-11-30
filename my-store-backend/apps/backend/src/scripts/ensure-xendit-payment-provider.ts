import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

const COUNTRY_CODE = "id"
const SYSTEM_PROVIDER_ID = "pp_system_default"
const MIDTRANS_PROVIDER_ID = "pp_midtrans_midtrans"
const XENDIT_PROVIDER_ID = "pp_xendit_xendit"

/**
 * Adds the custom Xendit provider to the Indonesia region. Safe to run more
 * than once: Midtrans and the manual provider are preserved.
 */
export default async function ensure_xendit_payment_provider({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  logger.info("[ensure-xendit-payment-provider] Checking the Indonesia region...")

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "countries.iso_2", "payment_providers.id"],
  })

  const region = (regions ?? []).find((candidate: any) =>
    (candidate.countries ?? []).some(
      (country: any) => country?.iso_2?.toLowerCase() === COUNTRY_CODE
    )
  )

  if (!region) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Region with country "${COUNTRY_CODE}" not found. Create the Indonesia region before running this script.`
    )
  }

  const currentProviders = new Set<string>(
    ((region as any).payment_providers ?? [])
      .map((provider: any) =>
        typeof provider === "string" ? provider : provider?.id
      )
      .filter(Boolean)
  )

  if (currentProviders.has(XENDIT_PROVIDER_ID)) {
    logger.info(
      "[ensure-xendit-payment-provider] The Xendit provider is already enabled for the Indonesia region."
    )
    return
  }

  const paymentProviders = Array.from(
    new Set([
      ...currentProviders,
      SYSTEM_PROVIDER_ID,
      MIDTRANS_PROVIDER_ID,
      XENDIT_PROVIDER_ID,
    ])
  )

  await updateRegionsWorkflow(container).run({
    input: {
      selector: { id: region.id },
      update: { payment_providers: paymentProviders },
    },
  })

  logger.info(
    `[ensure-xendit-payment-provider] Enabled ${XENDIT_PROVIDER_ID} for region "${region.name}".`
  )
}
