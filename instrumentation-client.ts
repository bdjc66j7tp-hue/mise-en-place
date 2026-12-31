// Error monitoring in visitors' browsers. Runs before the app starts.
import * as Sentry from '@sentry/nextjs'
import { sentryOptions } from '@/lib/sentry'

Sentry.init({
  ...sentryOptions,
  // Ignore noise that isn't our site's fault (browser extensions, cancelled loads).
  ignoreErrors: [
    'ResizeObserver loop limit exceeded',
    'ResizeObserver loop completed with undelivered notifications',
    'Non-Error promise rejection captured',
    /^AbortError/,
    /Load failed/,
    /Failed to fetch/,
  ],
  denyUrls: [/extensions\//i, /^chrome:\/\//i, /^chrome-extension:\/\//i, /^safari-(web-)?extension:/i],
})
