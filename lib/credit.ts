// lib/credit.ts
// Everything needed to credit a recipe's original creator: who they are
// (source_name, or an @handle read from the link), which site the original
// lives on, and the link itself.

import { detectSocialPlatform, PLATFORM_LABEL } from '@/lib/social'

export interface Credit {
  href: string
  site: string          // "Instagram", "TikTok", "recipetineats.com"
  name: string | null   // "@joshuaweissman", "Nagi Maehashi"
}

// Some social links include the poster's handle:
//   tiktok.com/@handle/video/123
//   instagram.com/handle/reel/ABC   (newer share links)
function handleFromUrl(url: URL): string | null {
  const parts = url.pathname.split('/').filter(Boolean)
  const host = url.hostname.toLowerCase()
  if (host.endsWith('tiktok.com') && parts[0]?.startsWith('@') && parts[0].length > 1) {
    return parts[0]
  }
  if (host.endsWith('instagram.com') && parts.length >= 3 && ['p', 'reel', 'reels', 'tv'].includes(parts[1])) {
    if (!['p', 'reel', 'reels', 'tv', 'stories', 'explore'].includes(parts[0])) return '@' + parts[0]
  }
  return null
}

export function getCredit(sourceUrl: string | null | undefined, sourceName?: string | null): Credit | null {
  if (!sourceUrl) return null
  let url: URL
  try { url = new URL(sourceUrl) } catch { return null }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const platform = detectSocialPlatform(sourceUrl)
  const site = platform ? PLATFORM_LABEL[platform] : url.hostname.replace(/^www\./, '')
  const name = (sourceName ?? '').trim() || handleFromUrl(url)

  return { href: url.toString(), site, name: name || null }
}
