// Error monitoring on the server (pages, API routes, server actions).
import * as Sentry from '@sentry/nextjs'
import { sentryOptions } from '@/lib/sentry'

export function register() {
  Sentry.init(sentryOptions)
}

// Report errors that happen while the server renders a page or answers a request.
export const onRequestError = Sentry.captureRequestError
