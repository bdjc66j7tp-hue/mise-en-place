// lib/social.ts
// Shared between the import page (client) and the import API route (server).
// Recognises links to social posts so they can be handled differently from
// recipe blogs: social pages are mostly login walls to a scraper, and the
// recipe lives in the post caption (or only in the video's audio).

export type SocialPlatform = 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'pinterest'

const HOSTS: { platform: SocialPlatform; match: RegExp }[] = [
  { platform: 'instagram', match: /(^|\.)instagram\.com$/ },
  { platform: 'tiktok',    match: /(^|\.)tiktok\.com$/ },
  { platform: 'facebook',  match: /(^|\.)(facebook\.com|fb\.watch)$/ },
  { platform: 'youtube',   match: /(^|\.)(youtube\.com|youtu\.be)$/ },
  { platform: 'pinterest', match: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/ },
]

export function detectSocialPlatform(url: string | null | undefined): SocialPlatform | null {
  if (!url) return null
  try {
    const host = new URL(url.trim()).hostname.toLowerCase()
    return HOSTS.find((h) => h.match.test(host))?.platform ?? null
  } catch {
    return null
  }
}

export const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  tiktok:    'TikTok',
  facebook:  'Facebook',
  youtube:   'YouTube',
  pinterest: 'Pinterest',
}
