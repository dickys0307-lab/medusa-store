import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
} from '@medusajs/framework/http'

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
  ],
})
