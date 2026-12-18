import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
} from '@medusajs/framework/http'

// Evidence uploads arrive as base64 data URLs inside the JSON body, so the
// parser limit is sized from the same env knobs the dispute module validates
// against (default 8MB x 6 files, plus base64 overhead and a small buffer).
const disputeEvidenceMaxMb = (() => {
  const mb = Number(process.env.DISPUTE_EVIDENCE_MAX_MB)
  return Number.isFinite(mb) && mb > 0 ? mb : 8
})()
const disputeEvidenceMaxFiles = (() => {
  const raw = Number(process.env.DISPUTE_EVIDENCE_MAX_FILES)
  const value = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 6
  return Math.min(value, 10)
})()
const disputeBodyParserLimit = `${Math.ceil(disputeEvidenceMaxMb * disputeEvidenceMaxFiles * 1.4) + 2}mb`

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/auth/google/link',
      middlewares: [
        authenticate('customer', ['bearer'], {
          allowUnregistered: true,
        }),
      ],
    },
    // Norda VIP membership: only signed-in customers can read their membership,
    // start a purchase or confirm a payment. We accept both the bearer token the
    // storefront forwards manually and a session cookie, mirroring the built-in
    // `/store/customers/me*` route so a valid customer session is never rejected.
    {
      method: ['GET'],
      matcher: '/store/membership/me',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/membership/subscribe',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/membership/confirm',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    // Customer order tracking proxy: the live RajaOngkir lookup runs server-side
    // and must only ever expose the signed-in customer's own order, so the
    // route is protected the same way as the built-in `/store/orders/:id`.
    {
      method: ['GET'],
      matcher: '/store/orders/:id/tracking',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    // Customer disputes (returns / refunds / complaints / COD): only the signed
    // in owner of the order may read or open a dispute. POST also accepts base64
    // evidence, hence the raised body-parser limit.
    {
      method: ['GET'],
      matcher: '/store/orders/:id/disputes',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/orders/:id/disputes',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
      bodyParser: { sizeLimit: disputeBodyParserLimit },
    },
    // Verified product reviews: only the signed-in owner of a completed order
    // may read the review state or submit a review for that order.
    {
      method: ['GET'],
      matcher: '/store/orders/:id/reviews',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/orders/:id/reviews',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    // Customer self-cancel: only the signed-in owner of an order that is still
    // awaiting payment or being processed may cancel it. The route re-validates
    // the live status before running the core cancel-order workflow.
    {
      method: ['POST'],
      matcher: '/store/orders/:id/cancel',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
  ],
})
