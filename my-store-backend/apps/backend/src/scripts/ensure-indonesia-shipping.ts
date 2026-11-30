import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
} from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateShippingOptionsWorkflow,
} from "@medusajs/medusa/core-flows"

const COUNTRY_CODE = "id"
const LOCATION_NAME = "Indonesia Warehouse"
const FULFILLMENT_SET_NAME = "Indonesia Warehouse delivery"
const SERVICE_ZONE_NAME = "Indonesia"
const MANUAL_PROVIDER_ID = "manual_manual"
const RAJAONGKIR_PROVIDER_ID = "rajaongkir_rajaongkir"
const RAJAONGKIR_OPTION_NAME = "RajaOngkir Shipping"
const RAJAONGKIR_OPTION_CODE = "rajaongkir"

function hasIdCountry(geoZones?: { country_code?: string }[] | null) {
  return (geoZones ?? []).some(
    (geoZone) => geoZone?.country_code?.toLowerCase() === COUNTRY_CODE
  )
}

function hasRelation(relations: any, id: string) {
  return ((relations ?? []) as { id?: string }[]).some(
    (relation) => relation?.id === id
  )
}

export default async function ensure_indonesia_shipping({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT
  )

  logger.info("[ensure-indonesia-shipping] Starting Indonesia shipping setup...")

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2"],
  })

  const region = (regions ?? []).find((candidate: any) =>
    (candidate.countries ?? []).some(
      (country: any) => country?.iso_2?.toLowerCase() === COUNTRY_CODE
    )
  )

  if (!region) {
    throw new Error(
      `Region with country "${COUNTRY_CODE}" not found. Create the Indonesia region before running this script.`
    )
  }

  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "default_sales_channel_id"],
  })

  let salesChannelId = (stores ?? [])[0]?.default_sales_channel_id as
    | string
    | undefined

  if (!salesChannelId) {
    const { data: salesChannels } = await query.graph({
      entity: "sales_channel",
      fields: ["id"],
    })
    salesChannelId = (salesChannels ?? [])[0]?.id
  }

  if (!salesChannelId) {
    throw new Error("No sales channel found to link the Indonesia stock location.")
  }

  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id", "type"],
  })

  const shippingProfile =
    (shippingProfiles ?? []).find((profile: any) => profile.type === "default") ??
    (shippingProfiles ?? [])[0]

  if (!shippingProfile) {
    throw new Error("No shipping profile found. Seed the store first.")
  }

  let { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "name",
      "fulfillment_providers.id",
      "fulfillment_sets.id",
      "sales_channels.id",
    ],
  })

  let stockLocation: any = (stockLocations ?? []).find(
    (location: any) => location.name === LOCATION_NAME
  )

  if (!stockLocation) {
    logger.info(
      `[ensure-indonesia-shipping] Creating stock location "${LOCATION_NAME}"...`
    )
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: LOCATION_NAME,
            address: {
              city: "Jakarta",
              country_code: "ID",
              address_1: "",
            },
          },
        ],
      },
    })

    const created = result[0]
    stockLocation = {
      id: created.id,
      name: created.name,
      fulfillment_providers: [],
      fulfillment_sets: [],
      sales_channels: [],
    }
  }

  for (const providerId of [MANUAL_PROVIDER_ID, RAJAONGKIR_PROVIDER_ID]) {
    if (!hasRelation(stockLocation.fulfillment_providers, providerId)) {
      logger.info(
        `[ensure-indonesia-shipping] Linking stock location to fulfillment provider "${providerId}"...`
      )
      await link.create({
        [Modules.STOCK_LOCATION]: {
          stock_location_id: stockLocation.id,
        },
        [Modules.FULFILLMENT]: {
          fulfillment_provider_id: providerId,
        },
      })
    }
  }

  let { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: [
      "id",
      "name",
      "type",
      "service_zones.id",
      "service_zones.name",
      "service_zones.geo_zones.country_code",
      "location.id",
    ],
  })

  let fulfillmentSet: any = (fulfillmentSets ?? []).find(
    (candidate: any) => candidate.name === FULFILLMENT_SET_NAME
  )

  if (!fulfillmentSet) {
    logger.info(
      `[ensure-indonesia-shipping] Creating fulfillment set "${FULFILLMENT_SET_NAME}"...`
    )
    fulfillmentSet = (await fulfillmentModuleService.createFulfillmentSets({
      name: FULFILLMENT_SET_NAME,
      type: "shipping",
      service_zones: [
        {
          name: SERVICE_ZONE_NAME,
          geo_zones: [
            {
              country_code: COUNTRY_CODE,
              type: "country",
            },
          ],
        },
      ],
    })) as any
  }

  let serviceZone: any = (fulfillmentSet.service_zones ?? []).find(
    (zone: any) => hasIdCountry(zone.geo_zones)
  )

  if (!serviceZone) {
    logger.info(
      `[ensure-indonesia-shipping] Adding Indonesia service zone to fulfillment set...`
    )
    const createdServiceZones =
      await fulfillmentModuleService.createServiceZones({
        name: SERVICE_ZONE_NAME,
        fulfillment_set_id: fulfillmentSet.id,
        geo_zones: [
          {
            country_code: COUNTRY_CODE,
            type: "country",
          },
        ],
      })

    serviceZone = Array.isArray(createdServiceZones)
      ? createdServiceZones[0]
      : createdServiceZones
  }

  if (!hasRelation(stockLocation.fulfillment_sets, fulfillmentSet.id)) {
    logger.info(
      "[ensure-indonesia-shipping] Linking stock location to fulfillment set..."
    )
    await link.create({
      [Modules.STOCK_LOCATION]: {
        stock_location_id: stockLocation.id,
      },
      [Modules.FULFILLMENT]: {
        fulfillment_set_id: fulfillmentSet.id,
      },
    })
  }

  if (!hasRelation(stockLocation.sales_channels, salesChannelId)) {
    logger.info(
      "[ensure-indonesia-shipping] Linking stock location to sales channel..."
    )
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: {
        id: stockLocation.id,
        add: [salesChannelId],
      },
    })
  }

  const { data: taxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
  })

  if (!hasIdCountry(taxRegions as any)) {
    logger.info(
      `[ensure-indonesia-shipping] Creating tax region for "${COUNTRY_CODE}"...`
    )
    await createTaxRegionsWorkflow(container).run({
      input: [
        {
          country_code: COUNTRY_CODE,
          provider_id: "tp_system",
        },
      ],
    })
  }

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  })

  const { data: inventoryLevels } = await query.graph({
    entity: "inventory_level",
    fields: ["inventory_item_id", "location_id"],
    filters: {
      location_id: stockLocation.id,
    },
  })

  const stockedItemIds = new Set(
    (inventoryLevels ?? []).map((level: any) => level.inventory_item_id)
  )

  const missingInventoryLevels = (inventoryItems ?? [])
    .filter((item: any) => !stockedItemIds.has(item.id))
    .map((item: any) => ({
      location_id: stockLocation.id,
      inventory_item_id: item.id,
      stocked_quantity: 1000000,
    }))

  if (missingInventoryLevels.length) {
    logger.info(
      `[ensure-indonesia-shipping] Creating ${missingInventoryLevels.length} inventory level(s)...`
    )
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: missingInventoryLevels,
      },
    })
  }

  const { data: existingShippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "price_type", "provider_id", "service_zone_id"],
  })

  const zoneOptions = (existingShippingOptions ?? []).filter(
    (candidate: any) => candidate.service_zone_id === serviceZone.id
  )

  const rajaongkirOption =
    zoneOptions.find((candidate: any) => candidate.name === RAJAONGKIR_OPTION_NAME) ??
    zoneOptions.find((candidate: any) => candidate.name === "JNE Reguler")

  if (!rajaongkirOption) {
    logger.info(
      `[ensure-indonesia-shipping] Creating calculated shipping option "${RAJAONGKIR_OPTION_NAME}"...`
    )
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: RAJAONGKIR_OPTION_NAME,
          price_type: "calculated",
          provider_id: RAJAONGKIR_PROVIDER_ID,
          service_zone_id: serviceZone.id,
          shipping_profile_id: shippingProfile.id,
          data: { source: "rajaongkir" },
          type: {
            label: "RajaOngkir",
            description: "Tarif ongkir dihitung langsung dari RajaOngkir saat checkout.",
            code: RAJAONGKIR_OPTION_CODE,
          },
          rules: [
            {
              attribute: "enabled_in_store",
              value: "true",
              operator: "eq",
            },
            {
              attribute: "is_return",
              value: "false",
              operator: "eq",
            },
          ],
        },
      ],
    })
  } else if (
    rajaongkirOption.name !== RAJAONGKIR_OPTION_NAME ||
    rajaongkirOption.price_type !== "calculated" ||
    rajaongkirOption.provider_id !== RAJAONGKIR_PROVIDER_ID
  ) {
    logger.info(
      `[ensure-indonesia-shipping] Updating shipping option "${rajaongkirOption.name}" to calculated RajaOngkir pricing...`
    )
    await updateShippingOptionsWorkflow(container).run({
      input: [
        {
          id: rajaongkirOption.id,
          name: RAJAONGKIR_OPTION_NAME,
          price_type: "calculated",
          provider_id: RAJAONGKIR_PROVIDER_ID,
          service_zone_id: serviceZone.id,
          shipping_profile_id: shippingProfile.id,
          data: { source: "rajaongkir" },
          type: {
            label: "RajaOngkir",
            description: "Tarif ongkir dihitung langsung dari RajaOngkir saat checkout.",
            code: RAJAONGKIR_OPTION_CODE,
          },
        },
      ],
    })
  }

  logger.info(
    "[ensure-indonesia-shipping] Done. Indonesia delivery is ready for checkout."
  )
}
