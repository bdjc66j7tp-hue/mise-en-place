import type { Metadata } from 'next'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Link from 'next/link'
import MealPlanner from '@/components/MealPlanner'
import RecipeGallery, { type GalleryRecipe } from '@/components/RecipeGallery'

export const metadata: Metadata = {
  title: 'Recipe gallery',
  description: 'Browse recipes from cooks around the world — mains, soups, vegan, pasta and desserts — each credited and linked to the original creator.',
}

export const dynamic = 'force-dynamic'

export default async function RecipesPage() {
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

  const { data: recipes, error } = await supabase
    .from('recipes')
    // Only the fields the gallery cards and search need (not steps, notes, etc.)
    .select('id, title, description, prep_time, cook_time, servings, difficulty, tags, ingredients, photo_url, source_url, source_name, created_at')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })

  // Bulk-fetch which of these recipes the current user has already favorited
  let favoritedIds = new Set<string>()
  if (user && recipes && recipes.length > 0) {
    const { data: favorites } = await supabase
      .from('favorites')
      .select('recipe_id')
      .eq('user_id', user.id)
      .in('recipe_id', recipes.map((r) => r.id))
    favoritedIds = new Set((favorites ?? []).map((f) => f.recipe_id))
  }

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

        {recipes && recipes.length === 0 && (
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

        {recipes && recipes.length > 0 && (
          <RecipeGallery
            recipes={recipes as GalleryRecipe[]}
            favoritedIds={[...favoritedIds]}
            userId={user?.id ?? null}
          />
        )}
      </div>
    </div>
  )
}