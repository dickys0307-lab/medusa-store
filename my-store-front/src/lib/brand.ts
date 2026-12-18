/**
 * Single source of truth for storefront branding + design tokens.
 * Change the values here to rebrand the whole UI (Nav, Footer, Hero, metadata).
 */
export const STOREFRONT_NAME = "NORDA"

export const STOREFRONT_TAGLINE = "Everyday essentials, thoughtfully made."

export const STOREFRONT_DESCRIPTION =
  "A curated storefront of clean, long-lasting products — designed with honest materials and no clutter."

/**
 * Strict brand palette: deep navy blue + golden yellow only.
 * Every surface is derived from these two hues or pure white.
 */
export const BRAND_NAVY = "#0F3B59" // Deep Navy / primary accent
export const BRAND_SLATE = "#5B7080" // Muted blue-gray for body copy
export const BRAND_WARM_GRAY = "#E2E8F0" // Cool hairline / border
export const BRAND_GOLD = "#DBA12C" // Golden Yellow / highlight accent
export const BRAND_EARTH = "#0F3B59" // Aliased to navy to keep the palette strict

/** Surfaces: pure white base with subtle navy/gold tints only. */
export const BRAND_CREAM = "#FFFFFF" // Page / section canvas
export const BRAND_SAND = "#FDF3DE" // Soft golden-yellow surface
export const BRAND_MIST = "#EAF1F7" // Soft navy-tinted surface
export const BRAND_BLUSH = "#FDF3DE" // Golden surface (blush removed)

/** Reusable button treatments so every primary action stays navy + gold. */
export const BRAND_PRIMARY_BUTTON =
  "!border-[#0F3B59] !bg-[#0F3B59] !text-white !shadow-none hover:!bg-[#0B2E45] hover:!border-[#0B2E45] disabled:!bg-[#0F3B59]/40 disabled:!border-transparent"

export const BRAND_SECONDARY_BUTTON =
  "!border-[#0F3B59] !bg-white !text-[#0F3B59] !shadow-none hover:!bg-[#0F3B59] hover:!text-white"

/** High-emphasis pill button used for cart + checkout primary actions. */
export const BRAND_ACTION_BUTTON = `${BRAND_PRIMARY_BUTTON} !h-12 !rounded-full !px-8 !text-[11px] !font-semibold !uppercase !tracking-[0.16em] !transition-all !duration-300 hover:!-translate-y-0.5 hover:!shadow-[0_18px_32px_-20px_rgba(15,59,89,0.7)] active:!translate-y-0`

/** Rounded, soft-shadowed surface shared by cart + checkout cards. */
export const BRAND_CARD =
  "rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_70px_-56px_rgba(15,59,89,0.55)]"

export const BRAND_GOLD_BADGE =
  "inline-flex items-center gap-1 rounded-full bg-[#FDF3DE] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6414]"

/**
 * Customer-service contact details — single source of truth for every help
 * surface (footer, contact page, support cards). Change the number here only.
 */
export const SUPPORT_PHONE_DISPLAY = "085931222178"
export const SUPPORT_WHATSAPP_URL = "https://wa.me/6285931222178"
export const SUPPORT_PHONE_TEL = "tel:085931222178"

export const palette = {
  navy: BRAND_NAVY,
  slate: BRAND_SLATE,
  warmGray: BRAND_WARM_GRAY,
  gold: BRAND_GOLD,
  earth: BRAND_EARTH,
  cream: BRAND_CREAM,
  sand: BRAND_SAND,
  mist: BRAND_MIST,
  blush: BRAND_BLUSH,
  white: "#FFFFFF",
  black: "#000000",
} as const
