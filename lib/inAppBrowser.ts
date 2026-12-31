// lib/inAppBrowser.ts — spots the browsers built into social apps.
// Google blocks "Sign in with Google" inside these, so the sign-in page
// offers the email link (and a way out to the phone's real browser) instead.

export type InAppBrowser = { app: string; android: boolean; ios: boolean } | null

const APPS: [RegExp, string][] = [
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, 'Facebook'],
  [/musical_ly|TikTok|BytedanceWebview|trill/i, 'TikTok'],
  [/Snapchat/i, 'Snapchat'],
  [/Pinterest/i, 'Pinterest'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Twitter|TwitterAndroid/i, 'X'],
  [/\bLine\//i, 'LINE'],
  [/MicroMessenger/i, 'WeChat'],
]

export function detectInAppBrowser(ua: string): InAppBrowser {
  for (const [re, app] of APPS) {
    if (re.test(ua)) return { app, android: /Android/i.test(ua), ios: /iPhone|iPad|iPod/i.test(ua) }
  }
  return null
}

/** On Android, a link that asks the phone to open this page in Chrome. */
export function openInChromeHref(url: string): string {
  const u = new URL(url)
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`
}
