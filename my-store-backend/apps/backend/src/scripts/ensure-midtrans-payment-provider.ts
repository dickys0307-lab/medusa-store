import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

const COUNTRY_CODE = "id"
const SYSTEM_PROVIDER_ID = "pp_system_default"
const MIDTRANS_PROVIDER_ID = "pp_midtrans_midtrans"

/**
 * Adds the custom Midtrans provider to the Indonesia region so
 * `GET /store/payment-providers?region_id=...` returns it to the storefront.
 *
 * Safe to run multiple times: existing providers are preserved.
 */
export default async function ensure_midtrans_payment_provider({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  logger.info(
    "[ensure-midtrans-payment-provider] Checking the Indonesia region..."
  )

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

  if (currentProviders.has(MIDTRANS_PROVIDER_ID)) {
    logger.info(
      "[ensure-midtrans-payment-provider] The Midtrans provider is already enabled for the Indonesia region."
    )
    return
  }

  const paymentProviders = Array.from(
    new Set([...currentProviders, SYSTEM_PROVIDER_ID, MIDTRANS_PROVIDER_ID])
  )

  await updateRegionsWorkflow(container).run({
    input: {
      selector: { id: region.id },
      update: { payment_providers: paymentProviders },
    },
  })

  logger.info(
    `[ensure-midtrans-payment-provider] Enabled ${MIDTRANS_PROVIDER_ID} for region "${region.name}".`
  )
}
