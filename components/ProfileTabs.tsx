// components/ProfileTabs.tsx
//
// A cook's recipes on their profile, in tabs: Added (public and private),
// Drafts (only the owner sees these), and Saved (the owner's hearts).
// The server sends one page at a time; tabs and page numbers are links
// (?tab=drafts&page=2), so long profiles stay fast.
import Link from 'next/link'
import RecipePhoto from '@/components/RecipePhoto'
import Pagination from '@/components/Pagination'

type Recipe = {
  id: string
  title: string
  photo_url: string | null
  visibility?: string
}

export type ProfileTab = 'added' | 'drafts' | 'saved'

type Props = {
  basePath: string                // e.g. /cook/<id>
  tab: ProfileTab
  recipes: Recipe[]               // just this page of the current tab
  page: number
  pageSize: number
  counts: { added: number; drafts: number | null; saved: number | null }  // null = tab hidden
  isOwnProfile: boolean
}

export function profileHref(basePath: string, tab: ProfileTab, page = 1): string {
  const p = new URLSearchParams()
  if (tab !== 'added') p.set('tab', tab)
  if (page > 1) p.set('page', String(page))
  const qs = p.toString()
  return qs ? `${basePath}?${qs}#recipes` : `${basePath}#recipes`
}

function RecipeGrid({ recipes, isOwnProfile, emptyTitle, emptySubtitle }: {
  recipes: Recipe[]
  isOwnProfile: boolean
  emptyTitle: string
  emptySubtitle: string
}) {
  if (recipes.length === 0) {
    return (
      <div style={{ background: 'white', borderRadius: '14px', padding: '40px 24px', border: '0.5px solid #E4DACB', textAlign: 'center', marginBottom: '40px' }}>
        <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '17px', color: '#21201D', marginBottom: '6px' }}>{emptyTitle}</div>
        <div style={{ fontSize: '12px', color: '#7A7468' }}>{emptySubtitle}</div>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px', marginBottom: '40px' }}>
      {recipes.map((recipe) => {
        return (
          <Link key={recipe.id} href={`/recipes/${recipe.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ background: 'white', borderRadius: '14px', overflow: 'hidden', border: '0.5px solid #E4DACB', height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ width: '100%', height: '160px', background: '#5C6B47', overflow: 'hidden' }}>
                <RecipePhoto src={recipe.photo_url} alt={recipe.title} seed={recipe.id} width={600} />
              </div>
              <div style={{ padding: '14px 16px 16px', flex: 1 }}>
                {isOwnProfile && recipe.visibility && recipe.visibility !== 'public' && (
                  <div style={{ marginBottom: '8px' }}>
                    <span style={{ display: 'inline-block', fontSize: '9px', padding: '2px 8px', borderRadius: '20px', textTransform: 'uppercase', letterSpacing: '0.06em', background: recipe.visibility === 'draft' ? '#F5E6C8' : '#E8D5A8', color: '#21201D', border: '0.5px solid #E4DACB' }}>
                      {recipe.visibility === 'draft' ? 'Draft' : 'Private'}
                    </span>
                  </div>
                )}
                <h3 style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '17px', color: '#21201D', fontWeight: '400', marginBottom: '4px', lineHeight: '1.3' }}>{recipe.title}</h3>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default function ProfileTabs({ basePath, tab, recipes, page, pageSize, counts, isOwnProfile }: Props) {
  const tabs: { key: ProfileTab; label: string; count: number | null }[] = [
    { key: 'added', label: 'Added', count: counts.added },
    { key: 'drafts', label: 'Drafts', count: counts.drafts },
    { key: 'saved', label: 'Saved', count: counts.saved },
  ]
  const visibleTabs = tabs.filter((t) => t.count !== null)
  const total = tabs.find((t) => t.key === tab)?.count ?? 0
  const lastPage = Math.max(1, Math.ceil(total / pageSize))

  const empty = {
    added: { title: 'No recipes yet', sub: isOwnProfile ? 'Import your first recipe to get started.' : "This cook hasn't added any recipes." },
    drafts: { title: 'No drafts', sub: 'Recipes you save as a draft wait here until you publish them.' },
    saved: { title: 'No saved recipes yet', sub: 'Tap the heart on any recipe to save it here for quick access.' },
  }[tab]

  return (
    <div>
      {visibleTabs.length > 1 && (
        <div style={{ display: 'flex', gap: '4px', background: '#F3EDE4', borderRadius: '10px', padding: '4px', width: 'fit-content', marginBottom: '20px', flexWrap: 'wrap' }}>
          {visibleTabs.map((t) => {
            const active = t.key === tab
            return (
              <Link
                key={t.key}
                href={profileHref(basePath, t.key)}
                scroll={false}
                aria-current={active ? 'page' : undefined}
                style={{
                  padding: '8px 18px', fontSize: '13px', borderRadius: '8px', textDecoration: 'none',
                  fontWeight: active ? 600 : 400,
                  background: active ? '#5C6B47' : 'transparent',
                  color: active ? '#F3EDE4' : '#5C6B47',
                }}
              >
                {t.label} ({t.count})
              </Link>
            )
          })}
        </div>
      )}

      {tab === 'drafts' && recipes.length > 0 && (
        <p style={{ fontSize: '12px', color: '#7A7468', marginTop: '-8px', marginBottom: '16px' }}>
          Only you can see drafts. When you publish one, it moves to Added in the spot where you first added it.
        </p>
      )}

      <RecipeGrid
        recipes={recipes}
        isOwnProfile={isOwnProfile}
        emptyTitle={empty.title}
        emptySubtitle={empty.sub}
      />

      <Pagination
        page={page}
        lastPage={lastPage}
        hrefFor={(n) => profileHref(basePath, tab, n)}
        label="Profile recipe pages"
      />
    </div>
  )
}
