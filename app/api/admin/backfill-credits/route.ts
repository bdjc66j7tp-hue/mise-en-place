// app/api/admin/backfill-credits/route.ts
// One-off (safe to re-run) admin task: fills in recipes.source_name — the
// original creator — for recipes imported before creator credit existed.
// Looks the creator up from the original post: @handle in the link, TikTok's
// oEmbed author, or the recipe page's own structured data / author meta tag.
// No AI involved; recipes where no creator can be found are left blank and
// listed so they can be filled in by hand on the recipe's edit page.
import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getCredit } from '@/lib/credit'
import { detectSocialPlatform } from '@/lib/social'

export const maxDuration = 60

const BATCH = 40

async function fetchWithTimeout(url: string, ms: number) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MiseEnPlaceBot/1.0; +https://www.miseenplacerecipes.com)',
        Accept: 'text/html,application/xhtml+xml',
      },
    })
  } finally {
    clearTimeout(timer)
  }
}

function cleanName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim()
  if (!s || s.length > 80 || /^https?:\/\//i.test(s)) return null
  return s
}

// author can be "Name", {name}, or an array of either
function authorFrom(value: unknown): string | null {
  if (!value) return null
  if (Array.isArray(value)) {
    const names = value.map(authorFrom).filter((n): n is string => !!n)
    return names.length ? names.slice(0, 2).join(' & ') : null
  }
  if (typeof value === 'object') return cleanName((value as Record<string, unknown>).name)
  return cleanName(value)
}

function findRecipeAuthor(node: unknown): string | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const n of node) { const a = findRecipeAuthor(n); if (a) return a }
    return null
  }
  const obj = node as Record<string, unknown>
  const type = obj['@type']
  const isRecipe = type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))
  if (isRecipe) {
    const a = authorFrom(obj.author)
    if (a) return a
  }
  if (obj['@graph']) return findRecipeAuthor(obj['@graph'])
  return null
}

function decodeEntities(s: string) {
  return s.replace(/&amp;/g, '&').replace(/&#039;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&#8217;/g, '’')
}

async function findCreator(sourceUrl: string): Promise<string | null> {
  // 1. Handle in the link itself (tiktok.com/@x/..., instagram.com/x/reel/...)
  const fromUrl = getCredit(sourceUrl)?.name
  if (fromUrl) return fromUrl

  const platform = detectSocialPlatform(sourceUrl)

  // 2. TikTok oEmbed
  if (platform === 'tiktok') {
    try {
      const res = await fetchWithTimeout(`https://www.tiktok.com/oembed?url=${encodeURIComponent(sourceUrl)}`, 8000)
      if (res.ok) {
        const d = await res.json() as { author_unique_id?: string; author_name?: string }
        if (d.author_unique_id) return '@' + d.author_unique_id
        if (d.author_name) return cleanName(d.author_name)
      }
    } catch { /* fall through */ }
    return null
  }

  // Other social sites block plain fetches — nothing reliable to read.
  if (platform) return null

  // 3. Recipe blogs: schema.org Recipe author, then <meta name="author">
  try {
    const res = await fetchWithTimeout(sourceUrl, 10000)
    if (!res.ok) return null
    const html = (await res.text()).slice(0, 1_500_000)

    const scripts = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
    for (const m of scripts) {
      try {
        const a = findRecipeAuthor(JSON.parse(m[1].trim()))
        if (a) return decodeEntities(a)
      } catch { /* some sites ship invalid JSON-LD */ }
    }

    const meta = html.match(/<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']author["']/i)
    if (meta) return cleanName(decodeEntities(meta[1]))
  } catch { /* unreachable page */ }

  return null
}

export async function POST() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        }
      }
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in to the site first (with your admin account).' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (!profile?.is_admin) return NextResponse.json({ error: 'This account is not an admin.' }, { status: 403 })

  const { data: recipes, error } = await supabase
    .from('recipes')
    .select('id, title, source_url, source_name')
    .not('source_url', 'is', null)
    .is('source_name', null)
    .limit(BATCH)

  if (error) {
    const hint = /source_name/.test(error.message)
      ? 'The "source_name" column hasn\'t been added in Supabase yet — run the one-line SQL first.'
      : error.message
    return NextResponse.json({ error: hint }, { status: 500 })
  }

  const updated: { title: string; name: string }[] = []
  const notFound: { id: string; title: string }[] = []
  const notAllowed: { title: string }[] = []

  // A few at a time so one slow site doesn't stall everything
  const rows = recipes ?? []
  for (let i = 0; i < rows.length; i += 5) {
    await Promise.all(rows.slice(i, i + 5).map(async (r) => {
      const name = r.source_url ? await findCreator(r.source_url) : null
      if (!name) { notFound.push({ id: r.id, title: r.title }); return }
      const { data: saved } = await supabase.from('recipes').update({ source_name: name }).eq('id', r.id).select('id')
      if (saved && saved.length > 0) updated.push({ title: r.title, name })
      else notAllowed.push({ title: r.title })
    }))
  }

  return NextResponse.json({ checked: rows.length, updated, notFound, notAllowed, more: rows.length === BATCH })
}
