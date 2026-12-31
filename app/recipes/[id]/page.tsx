import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import RecipeScaler from '@/components/RecipeScaler'
import { getCredit } from '@/lib/credit'
import { totalMinutes, parseMinutes } from '@/lib/time'
import { SITE_NAME, SITE_URL, isoDuration, snippet } from '@/lib/site'

export const dynamic = 'force-dynamic'

// Turns any Spotify URL into an embed URL.
// Returns null if it doesn't look like a Spotify link.
function getSpotifyEmbedUrl(url: string | null): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (!parsed.hostname.includes('spotify.com')) return null
    const path = parsed.pathname.replace(/^\/embed/, '')
    return `https://open.spotify.com/embed${path}`
  } catch {
    return null
  }
}

// Public read for the link preview and search listing only (no visitor session).
function publicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  )
}

// The page title and link preview (Instagram, iMessage, Google) for each recipe.
// Private and draft recipes get no description and are kept out of search.
export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
  const { id } = await params
  const { data: r } = await publicClient()
    .from('recipes')
    .select('title, description, photo_url, source_url, source_name, visibility')
    .eq('id', id)
    .maybeSingle()
  if (!r || (r.visibility && r.visibility !== 'public')) {
    return { title: 'Recipe', robots: { index: false, follow: false } }
  }
  const credit = getCredit(r.source_url, r.source_name)
  const by = credit ? ` Original recipe by ${credit.name ?? credit.site}.` : ''
  const description = snippet(`${r.description ?? ''}${by}`) || `${r.title} on ${SITE_NAME}.`
  const url = `${SITE_URL}/recipes/${id}`
  const images = r.photo_url ? [{ url: r.photo_url, alt: r.title }] : undefined
  return {
    title: r.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'article', url, title: r.title, description, images },
    twitter: { card: 'summary_large_image', title: r.title, description, images: r.photo_url ? [r.photo_url] : undefined },
  }
}

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // Called from a Server Component during a normal page render —
            // only Server Actions/Route Handlers can write cookies. Safe to
            // ignore here since this route doesn't rely on writing a refreshed
            // session cookie back; reads still work fine either way.
          }
        }
      }
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const { data: recipe } = await supabase.from('recipes').select('*').eq('id', id).single()

  if (!recipe) notFound()

  // Owners can edit; so can site admins (to help members).
  let isAdmin = false
  if (user && user.id !== recipe.user_id) {
    const { data: me } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
    isAdmin = !!me?.is_admin
  }
  const isOwner = user?.id === recipe.user_id || isAdmin
  const spotifyEmbedUrl = getSpotifyEmbedUrl(recipe.spotify_url)

  // Fetch the recipe author's profile for display
  const { data: authorProfile } = await supabase
    .from('profiles')
    .select('display_name, profile_photo_url')
    .eq('id', recipe.user_id)
    .single()

  // Has the current user already hearted this recipe?
  let initialFavorited = false
  if (user) {
    const { data: favorite } = await supabase
      .from('favorites')
      .select('id')
      .eq('user_id', user.id)
      .eq('recipe_id', id)
      .maybeSingle()
    initialFavorited = !!favorite
  }

  // Recipe details in the format Google reads for recipe search results.
  // Public recipes only; the original creator is named as the author.
  const credit = getCredit(recipe.source_url, recipe.source_name)
  const prepMin = parseMinutes(recipe.prep_time)
  const cookMin = parseMinutes(recipe.cook_time)
  const jsonLd = recipe.visibility === 'public' || !recipe.visibility ? {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.title,
    description: recipe.description ?? undefined,
    image: recipe.photo_url ? [recipe.photo_url] : undefined,
    author: credit
      ? { '@type': 'Person', name: credit.name ?? credit.site, url: credit.href }
      : { '@type': 'Organization', name: SITE_NAME },
    isBasedOn: recipe.source_url ?? undefined,
    datePublished: recipe.created_at ?? undefined,
    prepTime: isoDuration(prepMin),
    cookTime: isoDuration(cookMin),
    totalTime: isoDuration(totalMinutes(recipe.prep_time, recipe.cook_time)),
    recipeYield: recipe.servings ? `${recipe.servings} servings` : undefined,
    keywords: Array.isArray(recipe.tags) ? recipe.tags.join(', ') : undefined,
    recipeIngredient: recipe.ingredients ?? undefined,
    recipeInstructions: (recipe.steps ?? []).map((text: string) => ({ '@type': 'HowToStep', text })),
    nutrition: recipe.calories ? { '@type': 'NutritionInformation', calories: `${recipe.calories} calories` } : undefined,
    url: `${SITE_URL}/recipes/${recipe.id}`,
  } : null

  return (
    <>
    {jsonLd && (
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    )}
    <RecipeScaler
      recipe={recipe}
      isOwner={isOwner}
      spotifyEmbedUrl={spotifyEmbedUrl}
      userId={user?.id ?? null}
      authorProfile={authorProfile ?? null}
      initialFavorited={initialFavorited}
    />
    </>
  )
}