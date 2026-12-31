// app/api/import-recipe/route.ts
import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Firecrawl from '@mendable/firecrawl-js'
import * as Sentry from '@sentry/nextjs'
import { TECHNIQUES } from '@/lib/techniques'
import { detectSocialPlatform, PLATFORM_LABEL, type SocialPlatform } from '@/lib/social'
import { getCredit } from '@/lib/credit'
import { checkUsage, recordUsage } from '@/lib/usage'
import { kitchenLevel, levelLabel } from '@/lib/level'
import { normalizeTags } from '@/lib/tags'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const firecrawl = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY! })

// Imports can wait on Firecrawl's queue when several run at once.
export const maxDuration = 60

// Firecrawl fails or times out when too many pages are scraped at once on
// our plan. Retry a couple of times with a short pause instead of failing.
async function scrapeWithRetry(url: string, attempts = 2): Promise<{ data: { markdown?: string; content?: string; metadata?: Record<string, unknown> } }> {
  let lastErr: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      // Firecrawl's current (v2) API. The old v0 API this site used was retired.
      const doc = await firecrawl.scrape(url, { formats: ['markdown'], onlyMainContent: false, timeout: 25000 })
      if (doc?.markdown) {
        return { data: { markdown: doc.markdown, content: doc.markdown, metadata: (doc.metadata ?? {}) as Record<string, unknown> } }
      }
      lastErr = new Error('Firecrawl returned no page text')
    } catch (err) {
      lastErr = err
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 3000 * (i + 1)))
  }
  throw lastErr
}

// ── Technique auto-matching ──────────────────────────────────
// Scans recipe steps + ingredients for technique name/id keywords.
// Returns an array of matched technique IDs (up to 8 — a generous cap).
function matchTechniqueIds(
  steps: unknown,
  ingredients: unknown,
): string[] {
  const text = [
    ...(Array.isArray(steps) ? steps : []),
    ...(Array.isArray(ingredients) ? ingredients : []),
  ]
    .join(' ')
    .toLowerCase()

  if (!text.trim()) return []

  const matched: string[] = []

  for (const t of TECHNIQUES) {
    // Match against the technique name (first significant word is enough for broad coverage)
    // or the id itself (e.g. "brunoise", "saute", "braise")
    const nameWords = t.name.toLowerCase().replace(/[()\/éàèùâêîôûäëïöü]/g, (c) => {
      const map: Record<string, string> = { é:'e', à:'a', è:'e', ù:'u', â:'a', ê:'e', î:'i', ô:'o', û:'u', ä:'a', ë:'e', ï:'i', ö:'o', ü:'u' }
      return map[c] ?? c
    })
    const idWord = t.id.replace(/_/g, ' ')

    // Check if the text contains the full technique name, or a meaningful keyword
    const keywords = [nameWords, idWord, t.id]
    const hits = keywords.some((kw) => {
      // Use whole-word-ish matching: the keyword should appear as a standalone word or phrase
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`\\b${escaped}\\b`).test(text)
    })

    if (hits) matched.push(t.id)
    if (matched.length >= 8) break
  }

  return matched
}

// ── Nutrition parsing ────────────────────────────────────────────────────
// Claude returns a `nutrition` object alongside the recipe fields. Pull out
// the four values we store as columns, coercing to numbers and falling back
// to null for anything missing/malformed so a bad estimate never breaks the save.
function extractNutrition(recipe: Record<string, unknown>) {
  const n = recipe.nutrition as Record<string, unknown> | null | undefined
  if (!n || typeof n !== 'object') {
    return { calories: null, fat_g: null, sodium_mg: null, sugar_g: null }
  }
  const toNum = (v: unknown): number | null => {
    const num = typeof v === 'number' ? v : parseFloat(String(v))
    return Number.isFinite(num) ? num : null
  }
  return {
    calories:  toNum(n.calories),
    fat_g:     toNum(n.fat_g),
    sodium_mg: toNum(n.sodium_mg),
    sugar_g:   toNum(n.sugar_g),
  }
}

const RECIPE_JSON_PROMPT =
  'Extract this recipe and return JSON only with these fields: ' +
  'title, description, prep_time, cook_time, servings (number), ' +
  'difficulty (exactly one of: "Beginner", "Novice", "Line Cook", "Chef" — Beginner = anyone can make it, ' +
  'Novice = needs a little experience, Line Cook = confident technique and timing, Chef = advanced project cooking), ' +
  'ingredients (array of strings), steps (array of strings), tags (array of strings), ' +
  'photo_url (first full URL to a photo of the finished dish if visible, otherwise null), ' +
  'source_name (the name of the person who created the recipe — e.g. the blogger or chef named ' +
  'as author, or the @handle of the person who posted it on social media — if it is stated; ' +
  'otherwise null. Do not guess.), ' +
  'nutrition (object with your best estimate of PER-SERVING values based on the ingredients ' +
  'and servings count, with these numeric fields: calories (whole number), fat_g (grams, one ' +
  'decimal place), sodium_mg (milligrams, whole number), sugar_g (grams, one decimal place). ' +
  'These are estimates, not lab measurements — use standard nutrition knowledge for the ' +
  'ingredients and quantities given. If servings is missing or the recipe is too incomplete ' +
  'to estimate, set nutrition to null).'

// ── Social media posts ───────────────────────────────────────────────────
// Instagram/TikTok/etc. recipes live in the post caption, mixed in with emoji,
// hashtags and chatter — and sometimes only in the video's audio. These extra
// instructions tell Claude to pull out just the recipe, and to say so when the
// caption doesn't actually contain one, so we can ask the user to paste it.
const SOCIAL_PROMPT =
  ' This text comes from a social media post (caption, page text and metadata), so it may ' +
  'include emoji, hashtags, sponsor mentions, comments and other chatter — ignore everything ' +
  'that is not the recipe. Write the steps in your own clear, concise words as a numbered ' +
  'method. For source_name, prefer the @handle of the person who posted it if it appears. ' +
  'Set photo_url to null. If the text does not contain ' +
  'at least a list of ingredients, return exactly {"incomplete": true} and nothing else.'

const CAPTION_NEEDED = (platform: SocialPlatform) =>
  `We couldn't find the full recipe in that ${PLATFORM_LABEL[platform]} post — it may be ` +
  'private, or the recipe might only be spoken in the video. Open the post, copy the caption ' +
  '(or type out the ingredients and steps), and paste it in the box below. We\'ll keep the ' +
  'link so the creator still gets credit.'

async function fetchWithTimeout(url: string, ms: number) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'MiseEnPlaceBot/1.0 (+https://www.miseenplacerecipes.com)' } })
  } finally {
    clearTimeout(timer)
  }
}

// Best-effort fetch of a social post's caption. Returns null if nothing useful
// could be read — the caller then asks the user to paste the caption.
async function fetchSocialText(url: string, platform: SocialPlatform): Promise<string | null> {
  const parts: string[] = []

  // TikTok has a public oEmbed endpoint whose `title` is the full caption.
  if (platform === 'tiktok') {
    try {
      const res = await fetchWithTimeout(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, 8000)
      if (res.ok) {
        const data = await res.json() as { title?: string; author_name?: string; author_unique_id?: string }
        if (data.author_unique_id || data.author_name) {
          parts.push(`Posted by: ${data.author_unique_id ? '@' + data.author_unique_id : data.author_name}`)
        }
        if (data.title) parts.push(`Caption: ${data.title}`)
      }
    } catch (err) {
      console.error('TikTok oEmbed error:', err)
    }
  }

  // Everything else (and TikTok as a fallback): let Firecrawl try the page.
  if (parts.length < 2) {
    try {
      const scraped = await scrapeWithRetry(url)
      const meta = (scraped?.data?.metadata || {}) as Record<string, unknown>
      const pick = (...keys: string[]) => keys.map((k) => meta[k]).find((v) => typeof v === 'string' && v.trim()) as string | undefined
      const title = pick('ogTitle', 'og:title', 'title')
      const description = pick('ogDescription', 'og:description', 'description')
      const content = (scraped?.data?.markdown || scraped?.data?.content || '') as string
      if (title) parts.push(`Title: ${title}`)
      if (description) parts.push(`Description: ${description}`)
      if (content.trim()) parts.push(`Page text: ${content.slice(0, 15000)}`)
    } catch (err) {
      console.error('Firecrawl (social) error:', err)
      Sentry.captureException(err, { tags: { feature: 'import', step: 'firecrawl-social' }, extra: { url } })
    }
  }

  const text = parts.join('\n\n').trim()
  return text.length > 40 ? text : null
}

// Run the standard extraction prompt over plain text.
async function extractRecipeFromText(text: string, extraInstructions = ''): Promise<Record<string, unknown>> {
  const message = await anthropic.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 2000,
    messages: [{
      role: 'user',
      content: RECIPE_JSON_PROMPT + extraInstructions + ' Recipe: ' + text
    }]
  })
  const content = message.content[0]
  if (content.type !== 'text') throw new Error('Unexpected response type')
  const cleaned = content.text.replace(/```json/g, '').replace(/```/g, '').trim()
  return JSON.parse(cleaned)
}

function isIncomplete(recipe: Record<string, unknown>): boolean {
  return recipe.incomplete === true ||
    !Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          }
        }
      }
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'You must be signed in to import recipes' }, { status: 401 })
    }

    const usage = await checkUsage(supabase, user.id, 'import')
    if (!usage.allowed) {
      return NextResponse.json({ error: usage.message }, { status: 429 })
    }

    const body = await request.json()
    const { text, url, image, imageMediaType } = body

    if (!text && !url && !image) {
      return NextResponse.json({ error: 'Please provide a URL, recipe text, or photo' }, { status: 400 })
    }

    let recipe: Record<string, unknown>
    let photo_url: string | null = null
    const source_url = typeof url === 'string' && url.trim() ? url.trim() : null
    const platform = detectSocialPlatform(source_url)

    // Already imported this exact link? Return that recipe instead of a duplicate.
    if (source_url && !image) {
      const { data: existing } = await supabase
        .from('recipes')
        .select('*')
        .eq('user_id', user.id)
        .eq('source_url', source_url)
        .limit(1)
        .maybeSingle()
      if (existing) {
        return NextResponse.json({ recipe: existing, alreadyImported: true })
      }
    }

    await recordUsage(supabase, user.id, 'import')

    // -------------------------------------------------------------------------
    // Mode 1: Image (camera / photo of recipe card)
    // Claude vision reads the image directly — no Firecrawl needed.
    // -------------------------------------------------------------------------
    if (image) {
      const mediaType = (imageMediaType || 'image/jpeg') as
        'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'

      const message = await anthropic.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: image }
            },
            {
              type: 'text',
              text:
                'This is a photo of a recipe card or printed recipe. ' +
                RECIPE_JSON_PROMPT +
                ' Set photo_url to null (the image is the card itself, not a dish photo).'
            }
          ]
        }]
      })

      const content = message.content[0]
      if (content.type !== 'text') throw new Error('Unexpected response type')
      const cleaned = content.text.replace(/```json/g, '').replace(/```/g, '').trim()
      recipe = JSON.parse(cleaned)
      photo_url = null // card photos aren't dish photos
    }

    // -------------------------------------------------------------------------
    // Mode 2a: Pasted text / caption (optionally with the original post's link,
    // which is kept as source_url so the creator is credited)
    // -------------------------------------------------------------------------
    else if (text) {
      recipe = await extractRecipeFromText(text, platform ? SOCIAL_PROMPT : '')
      if (platform) {
        if (isIncomplete(recipe)) {
          return NextResponse.json(
            { error: CAPTION_NEEDED(platform) + ' (The text you pasted doesn\'t seem to include the ingredients yet.)', needsCaption: true, platform },
            { status: 422 }
          )
        }
      }
      photo_url = null
    }

    // -------------------------------------------------------------------------
    // Mode 2b: Social media link (Instagram, TikTok, ...) — read the caption.
    // If the recipe isn't in it, ask the user to paste the caption instead.
    // Photos aren't taken from social posts: their image links expire within
    // days and the photo belongs to the creator. Users can add one afterwards.
    // -------------------------------------------------------------------------
    else if (platform && source_url) {
      const socialText = await fetchSocialText(source_url, platform)
      if (!socialText) {
        return NextResponse.json({ error: CAPTION_NEEDED(platform), needsCaption: true, platform }, { status: 422 })
      }
      recipe = await extractRecipeFromText(socialText, SOCIAL_PROMPT)
      if (isIncomplete(recipe)) {
        return NextResponse.json({ error: CAPTION_NEEDED(platform), needsCaption: true, platform }, { status: 422 })
      }
      photo_url = null
    }

    // -------------------------------------------------------------------------
    // Mode 2c: Recipe website URL — Firecrawl scrape + Claude text extraction
    // (the guard at the top guarantees url is set if we reach here)
    // -------------------------------------------------------------------------
    else {
      let recipeText = ''
      try {
        const scraped = await scrapeWithRetry(url)
        const pageContent = scraped?.data?.content || scraped?.data?.markdown || null
        if (!pageContent) {
          return NextResponse.json(
            { error: 'Could not read that URL. Try pasting the recipe text instead.' },
            { status: 400 }
          )
        }
        recipeText = pageContent
        const meta = scraped?.data?.metadata || {}
        photo_url =
          (meta.ogImage as string | undefined) ||
          (meta['og:image'] as string | undefined) ||
          (meta.twitterImage as string | undefined) ||
          (meta.image as string | undefined) ||
          null
      } catch (err) {
        console.error('Firecrawl error:', err)
        Sentry.captureException(err, { tags: { feature: 'import', step: 'firecrawl' }, extra: { url } })
        return NextResponse.json(
          { error: 'Could not fetch that URL. Try pasting the recipe text instead.' },
          { status: 400 }
        )
      }

      const message = await anthropic.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: RECIPE_JSON_PROMPT + ' Recipe: ' + recipeText
        }]
      })

      const content = message.content[0]
      if (content.type !== 'text') throw new Error('Unexpected response type')
      const cleaned = content.text.replace(/```json/g, '').replace(/```/g, '').trim()
      const parsed = JSON.parse(cleaned)

      // Prefer Firecrawl og:image over anything Claude found in the text
      const rawPhotoUrl = photo_url ||
        (typeof parsed.photo_url === 'string' && parsed.photo_url.startsWith('http')
          ? parsed.photo_url
          : null)
      photo_url = rawPhotoUrl ? rawPhotoUrl.replace(/^http:\/\//, 'https://') : null
      recipe = parsed
    }


    // -------------------------------------------------------------------------
    // Auto-match techniques from the recipe's steps + ingredients
    // -------------------------------------------------------------------------
    const technique_ids = matchTechniqueIds(recipe.steps, recipe.ingredients)
    const nutrition = extractNutrition(recipe)

    // -------------------------------------------------------------------------
    // Save to Supabase (same for all modes)
    // -------------------------------------------------------------------------
    // Credit the original creator: what Claude found, or an @handle in the link
    const source_name = getCredit(source_url, typeof recipe.source_name === 'string' ? recipe.source_name : null)?.name ?? null

    const row = {
      title:         recipe.title,
      description:   recipe.description,
      prep_time:     recipe.prep_time,
      cook_time:     recipe.cook_time,
      servings:      recipe.servings,
      difficulty:    levelLabel(kitchenLevel(typeof recipe.difficulty === 'string' ? recipe.difficulty : null)) ?? recipe.difficulty ?? null,
      ingredients:   recipe.ingredients,
      steps:         recipe.steps,
      tags:          normalizeTags(recipe.tags),
      technique_ids: technique_ids.length > 0 ? technique_ids : null,
      source_url,
      source_name,
      photo_url,
      user_id:       user.id,
      calories:      nutrition.calories,
      fat_g:         nutrition.fat_g,
      sodium_mg:     nutrition.sodium_mg,
      sugar_g:       nutrition.sugar_g,
    }

    let { data, error } = await supabase.from('recipes').insert([row]).select().single()

    // If the source_name column hasn't been added in Supabase yet, save
    // without it rather than failing the whole import.
    if (error && /source_name/.test(error.message)) {
      const { source_name: _omit, ...rowWithoutCredit } = row
      void _omit
      ;({ data, error } = await supabase.from('recipes').insert([rowWithoutCredit]).select().single())
    }

    if (error) {
      console.error('Supabase error:', JSON.stringify(error))
      return NextResponse.json({ recipe, saved: false, error: error.message })
    }

    return NextResponse.json({ recipe: data, saved: true })

  } catch (error) {
    console.error('Recipe import error:', error)
    return NextResponse.json({ error: 'Failed to import recipe. Please try again.' }, { status: 500 })
  }
}
