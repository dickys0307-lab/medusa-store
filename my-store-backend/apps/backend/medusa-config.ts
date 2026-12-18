import {
  ContainerRegistrationKeys,
  loadEnv,
  defineConfig,
  Modules,
} from '@medusajs/framework/utils'

import {
  describeMidtransEnv,
  ensureMidtransEnv,
  readEnv,
} from './src/modules/midtrans/env'
import {
  describeXenditEnv,
  ensureXenditEnv,
} from './src/modules/xendit/env'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())
// Also load `.env` from the backend workspace/repo root when Medusa is started
// from a different working directory.
ensureMidtransEnv()
ensureXenditEnv()

const parsePositiveNumber = (value: string | undefined): number | undefined => {
  if (!value) {
    return undefined
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

const midtransOptions = {
  serverKey: readEnv('MIDTRANS_SERVER_KEY'),
  clientKey: readEnv('MIDTRANS_CLIENT_KEY'),
  // Defaults to the Sandbox environment unless explicitly disabled.
  sandbox: (readEnv('MIDTRANS_SANDBOX') ?? 'true').toLowerCase() !== 'false',
  requestTimeoutMs: parsePositiveNumber(
    readEnv('MIDTRANS_REQUEST_TIMEOUT_MS')
  ),
}

const xenditOptions = {
  secretKey: readEnv('XENDIT_SECRET_KEY'),
  webhookToken: readEnv('XENDIT_WEBHOOK_TOKEN'),
  currency: readEnv('XENDIT_CURRENCY'),
  requestTimeoutMs: parsePositiveNumber(
    readEnv('XENDIT_REQUEST_TIMEOUT_MS')
  ),
  storeUrl: readEnv('XENDIT_STORE_URL'),
  successUrl: readEnv('XENDIT_SUCCESS_URL'),
  failureUrl: readEnv('XENDIT_FAILURE_URL'),
}

const parseCorsOrigins = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

// Google SSO starts on the browser from the storefront origin, but Medusa
// applies `authCors` (not `storeCors`) to every `/auth/*` route. Keep the
// storefront origin in authCors so the Google login/callback requests are not
// rejected by the browser before the configured provider is ever reached.
const authCors = Array.from(
  new Set([
    ...parseCorsOrigins(process.env.AUTH_CORS),
    ...parseCorsOrigins(process.env.STORE_CORS),
    ...parseCorsOrigins(process.env.STORE_URL),
  ])
).join(',')

const googleAuthOptions = {
  clientId: readEnv('GOOGLE_CLIENT_ID'),
  clientSecret: readEnv('GOOGLE_CLIENT_SECRET'),
  callbackUrl: readEnv('GOOGLE_CALLBACK_URL'),
}

const isGoogleAuthConfigured = Boolean(
  googleAuthOptions.clientId &&
    googleAuthOptions.clientSecret &&
    googleAuthOptions.callbackUrl
)

const authProviders = [
  {
    resolve: '@medusajs/medusa/auth-emailpass',
    id: 'emailpass',
  },
  ...(isGoogleAuthConfigured
    ? [
        {
          resolve: '@medusajs/medusa/auth-google',
          id: 'google',
          options: googleAuthOptions,
        },
      ]
    : []),
]

// Sanitized boot diagnostics: shows presence/length only, never the key value.
console.info(`[midtrans] ${describeMidtransEnv(midtransOptions)}`)
console.info(`[xendit] ${describeXenditEnv(xenditOptions)}`)
console.info(
  `[google] GOOGLE_CLIENT_ID=${googleAuthOptions.clientId ? 'set' : 'missing'} GOOGLE_CLIENT_SECRET=${googleAuthOptions.clientSecret ? 'set' : 'missing'} GOOGLE_CALLBACK_URL=${googleAuthOptions.callbackUrl ? 'set' : 'missing'} provider=${isGoogleAuthConfigured ? 'enabled' : 'disabled'}`
)

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  },
  modules: [
    {
      resolve: "./src/modules/email-otp",
    },
    {
      // Flash Sale / Hot Sale / Top Pick ribbons + sale prices (price lists).
      resolve: "./src/modules/flash-sale",
    },
    {
      // Norda VIP membership plans + customer voucher wallet.
      resolve: "./src/modules/membership",
    },
    {
      // Automatic email notifications (order placed, payment captured,
      // abandoned cart) + delivery log shown in the Admin dashboard.
      resolve: "./src/modules/email-notification",
    },
    {
      // Customer complaints / returns / refunds / COD disputes + admin review.
      resolve: "./src/modules/dispute",
    },
    {
      // Verified product reviews & star ratings + admin moderation.
      resolve: "./src/modules/review",
    },
    {
      resolve: '@medusajs/medusa/auth',
      dependencies: [Modules.CACHE, ContainerRegistrationKeys.LOGGER],
      options: {
        providers: authProviders,
      },
    },
    {
      resolve: '@medusajs/medusa/fulfillment',

      options: {
        providers: [
          {
            resolve: './src/modules/rajaongkir-fulfillment',
            id: 'rajaongkir',
          },
          {
            resolve: '@medusajs/medusa/fulfillment-manual',
            id: 'manual',
          },
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/payment',
      options: {
        providers: [
          {
            // Custom Midtrans provider (no external npm plugin).
            // Webhook URL for the Midtrans dashboard:
            //   {BACKEND_URL}/hooks/payment/pp_midtrans_midtrans
            resolve: './src/modules/midtrans',
            id: 'midtrans',
            options: midtransOptions,
          },
          {
            // Custom Xendit Invoice provider (no external npm plugin).
            // Webhook URL for the Xendit dashboard:
            //   {BACKEND_URL}/hooks/payment/pp_xendit_xendit
            resolve: './src/modules/xendit',
            id: 'xendit',
            options: xenditOptions,
          },
        ],
      },
    },
  ],
})

