// lib/sentry.ts — shared settings for error monitoring (Sentry).
// The DSN is a public address (it's meant to sit in website code), not a secret.
export const SENTRY_DSN =
  process.env.NEXT_PUBLIC_SENTRY_DSN ||
  'https://ae279318d06f0bd87e323a01f23e5195@o4512698342768640.ingest.us.sentry.io/4512698361577472'

export const sentryOptions = {
  dsn: SENTRY_DSN,
  // Only report from the live site, not from test copies or local builds.
  enabled:
    typeof window !== 'undefined'
      ? /(^|\.)miseenplacerecipes\.com$/.test(window.location.hostname)
      : process.env.VERCEL_ENV === 'production',
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV || 'development',
  // Errors only: no performance tracing or session recordings (keeps us in the free plan
  // and avoids collecting more than we need).
  tracesSampleRate: 0,
  // Never attach names, emails, IP addresses or cookies to error reports.
  sendDefaultPii: false,
}
