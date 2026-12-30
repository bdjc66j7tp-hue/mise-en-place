import type { Metadata } from 'next'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Link from 'next/link'
import MealPlanner from '@/components/MealPlanner'
import RecipeGallery, { type GalleryRecipe, type GalleryFilters, type TimeFilter } from '@/components/RecipeGallery'

export const metadata: Metadata = {
  title: 'Recipe gallery',
  description: 'Browse recipes from cooks around the world — mains, soups, vegan, pasta and desserts — each credited and linked to the original creator.',
}

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 24

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? ''
}

function readFilters(sp: Record<string, string | string[] | undefined>): GalleryFilters {
  const time = one(sp.time)
  const page = parseInt(one(sp.page), 10)
  return {
    q: one(sp.q).slice(0, 100),
    tags: one(sp.tags).split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10),
    difficulty: one(sp.difficulty).trim().toLowerCase() || null,
    time: (time === '30' || time === '60' ? time : 'any') as TimeFilter,
    saved: one(sp.saved) === '1',
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10000) : 1,
  }
}

export default async function RecipesPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = readFilters(await searchParams)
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

  // The member's saved recipes (for hearts, and for "Saved only").
  let favoritedIds: string[] = []
  if (user) {
    const { data: favorites } = await supabase.from('favorites').select('recipe_id').eq('user_id', user.id)
    favoritedIds = (favorites ?? []).map((f) => f.recipe_id)
  }

  // One page of matching recipes, searched in the database (migration 0005).
  let recipes: GalleryRecipe[] = []
  let total = 0
  let error: { message: string } | null = null
  const savedFilterIds = filters.saved && user ? favoritedIds : null
  const { data: rows, error: searchError } = await supabase.rpc('search_recipes', {
    p_query: filters.q || null,
    p_tags: filters.tags.length ? filters.tags : null,
    p_difficulty: filters.difficulty,
    p_max_minutes: filters.time === 'any' ? null : Number(filters.time),
    p_ids: savedFilterIds,
    p_limit: PAGE_SIZE,
    p_offset: (filters.page - 1) * PAGE_SIZE,
  })

  if (!searchError) {
    recipes = (rows ?? []) as GalleryRecipe[]
    total = rows && rows.length > 0 ? Number((rows[0] as { total_count: number }).total_count) : 0
    // Asked for a page past the end (e.g. an old link): still report the real total.
    if (rows && rows.length === 0 && filters.page > 1) {
      const { data: firstRow } = await supabase.rpc('search_recipes', {
        p_query: filters.q || null,
        p_tags: filters.tags.length ? filters.tags : null,
        p_difficulty: filters.difficulty,
        p_max_minutes: filters.time === 'any' ? null : Number(filters.time),
        p_ids: savedFilterIds,
        p_limit: 1,
        p_offset: 0,
      })
      total = firstRow && firstRow.length > 0 ? Number((firstRow[0] as { total_count: number }).total_count) : 0
    }
  } else {
    // Search function not installed yet: simple paged list, title search only.
    console.error('search_recipes failed, using simple list:', searchError.message)
    let query = supabase
      .from('recipes')
      .select('id, title, description, prep_time, cook_time, servings, difficulty, tags, photo_url, source_url, source_name, created_at', { count: 'exact' })
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1)
    if (filters.q) query = query.ilike('title', `%${filters.q.replace(/[%_,()]/g, ' ')}%`)
    if (savedFilterIds) query = query.in('id', savedFilterIds.length ? savedFilterIds : ['00000000-0000-0000-0000-000000000000'])
    const res = await query
    recipes = (res.data ?? []) as GalleryRecipe[]
    total = res.count ?? recipes.length
    error = res.error
  }

  // Tag and difficulty chips.
  let allTags: string[] = []
  let difficulties: string[] = []
  const { data: facets } = await supabase.rpc('gallery_facets', { p_tag_limit: 60 })
  if (facets) {
    allTags = (facets as { tags?: string[] }).tags ?? []
    difficulties = ((facets as { difficulties?: string[] }).difficulties ?? []).sort((a, b) => {
      const order = ['easy', 'medium', 'intermediate', 'hard', 'advanced']
      const ia = order.indexOf(a), ib = order.indexOf(b)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b)
    })
  }

  const filtersActive = !!filters.q || filters.tags.length > 0 || !!filters.difficulty || filters.time !== 'any' || filters.saved

  return (
    <div style={{ minHeight: '100vh', background: '#F3EDE4' }}>

      <MealPlanner />

      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '40px 24px' }}>

        <h1 style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '32px', color: '#21201D', fontWeight: '400', marginBottom: '20px' }}>
          Community recipes
        </h1>
        {error && (
          <div style={{ background: 'white', borderRadius: '14px', padding: '24px', border: '0.5px solid #E4DACB', marginBottom: '16px' }}>
            <div style={{ fontSize: '13px', color: '#7A7468' }}>Couldn&apos;t load recipes: {error.message}</div>
          </div>
        )}

        {total === 0 && !filtersActive && !error && (
          <div style={{ background: 'white', borderRadius: '14px', padding: '40px 24px', border: '0.5px solid #E4DACB', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '20px', color: '#21201D', marginBottom: '8px' }}>
              No recipes yet
            </div>
            <div style={{ fontSize: '13px', color: '#7A7468', marginBottom: '20px' }}>
              Be the first to share a recipe with the community.
            </div>
            <Link href="/import" style={{ display: 'inline-block', background: '#5C6B47', color: '#F3EDE4', padding: '10px 20px', borderRadius: '8px', fontSize: '13px', textDecoration: 'none' }}>
              Import a recipe
            </Link>
          </div>
        )}

        {(total > 0 || filtersActive) && (
          <RecipeGallery
            recipes={recipes}
            total={total}
            pageSize={PAGE_SIZE}
            filters={filters}
            allTags={allTags}
            difficulties={difficulties}
            favoritedIds={favoritedIds}
            userId={user?.id ?? null}
          />
        )}
      </div>
    </div>
  )
}