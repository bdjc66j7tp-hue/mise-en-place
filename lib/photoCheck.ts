// lib/photoCheck.ts — checks whether recipe photo links actually load,
// the way a visitor's browser on our site would request them.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

export type PhotoResult = { ok: boolean; reason?: string }

async function checkOne(url: string): Promise<PhotoResult> {
  let parsed: URL
  try { parsed = new URL(url) } catch { return { ok: false, reason: 'not a valid link' } }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { ok: false, reason: 'not a web link' }
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': UA, Referer: 'https://www.miseenplacerecipes.com/', Accept: 'image/avif,image/webp,image/*,*/*;q=0.8', Range: 'bytes=0-2047' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    })
    const type = res.headers.get('content-type') ?? ''
    res.body?.cancel().catch(() => {})
    if (res.status === 403 || res.status === 401) return { ok: false, reason: 'the site blocks other sites from showing it' }
    if (res.status === 404 || res.status === 410) return { ok: false, reason: 'the photo has been removed' }
    if (!res.ok) return { ok: false, reason: `the photo site answered ${res.status}` }
    if (!type.startsWith('image/')) return { ok: false, reason: 'the link isn’t a picture' }
    return { ok: true }
  } catch (err) {
    const name = (err as Error)?.name
    return { ok: false, reason: name === 'TimeoutError' ? 'the photo site didn’t answer' : 'couldn’t reach the photo site' }
  }
}

/** Check many photo links, a few at a time. */
export async function checkPhotos(urls: string[], concurrency = 12): Promise<Map<string, PhotoResult>> {
  const unique = [...new Set(urls)]
  const results = new Map<string, PhotoResult>()
  let next = 0
  async function worker() {
    while (next < unique.length) {
      const url = unique[next++]
      results.set(url, await checkOne(url))
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, worker))
  return results
}
