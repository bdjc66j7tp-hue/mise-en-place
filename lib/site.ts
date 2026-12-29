// lib/site.ts — one place for the site's public address and description.
export const SITE_URL = 'https://www.miseenplacerecipes.com'
export const SITE_NAME = 'Mise en Place'
export const SITE_DESCRIPTION =
  'Save recipes from Instagram, TikTok and any website into one clean, searchable cookbook — always credited to the cook who made them.'

/** Plain text for meta descriptions: no line breaks, at most ~155 characters. */
export function snippet(text: string | null | undefined, max = 155): string {
  const s = (text ?? '').replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  return s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…'
}

/** "45 minutes" → "PT45M" (ISO 8601, which Google's recipe results read). */
export function isoDuration(minutes: number | null): string | undefined {
  if (!minutes || minutes <= 0) return undefined
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}`
}
