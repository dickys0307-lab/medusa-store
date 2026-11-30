import { getLocaleHeader } from "@lib/util/get-locale-header"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"

// Defaults to standard port for Medusa server
let MEDUSA_BACKEND_URL = "http://localhost:9000"

if (process.env.MEDUSA_BACKEND_URL) {
  MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL
}

// The Medusa JS SDK ships without a request timeout, so a slow backend (e.g. a
// big catalogue on its very first uncached load) would otherwise hang the
// request indefinitely. Keep a generous ceiling so normal large responses are
// never cut short, but slow requests eventually fail fast and can be retried.
const FETCH_TIMEOUT_MS = Number(process.env.MEDUSA_FETCH_TIMEOUT_MS) || 60000

export const sdk = new Medusa({
  baseUrl: MEDUSA_BACKEND_URL,
  debug: false,
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  const headers = init?.headers ?? {}
  let localeHeader: Record<string, string | null> | undefined
  try {
    localeHeader = await getLocaleHeader()
    headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
  } catch {}

  const newHeaders = {
    ...localeHeader,
    ...headers,
  }

  // Abort the request if the backend takes too long, while still honouring any
  // signal the caller already provided.
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  const callerSignal = init?.signal

  const forwardAbort = () => controller.abort()
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort()
    } else {
      callerSignal.addEventListener("abort", forwardAbort)
    }
  }

  try {
    return await originalFetch(input, {
      ...init,
      headers: newHeaders,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timeout)
    callerSignal?.removeEventListener("abort", forwardAbort)
  }
}
