import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { SITE_URL } from '@/lib/site'

// Rebuilt at most once an hour, so new public recipes show up without
// querying the database on every crawler visit.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/recipes`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/techniques`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/faq`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.2 },
  ]

  try {
    // Public data only, read with the public key and no visitor session.
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } }
    )
    const { data } = await supabase
      .from('recipes')
      .select('id, created_at')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(45000)
    for (const r of data ?? []) {
      pages.push({
        url: `${SITE_URL}/recipes/${r.id}`,
        lastModified: r.created_at ? new Date(r.created_at) : undefined,
        changeFrequency: 'monthly',
        priority: 0.7,
      })
    }
  } catch (err) {
    console.error('Sitemap: could not list recipes', err)
  }
  return pages
}
