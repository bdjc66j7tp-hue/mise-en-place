'use client'
// components/RecipeGallery.tsx
//
// The recipe gallery's search, filters, results and page numbers.
// The server does the searching: this component only shows one page of
// results and changes the address (?q=…&tags=…&page=2) when a filter changes,
// which loads the matching page. That keeps the page fast at any size.

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import FavoriteButton from '@/components/FavoriteButton'
import { getCredit } from '@/lib/credit'
import RecipePhoto from '@/components/RecipePhoto'
import { KITCHEN_LEVELS, displayLevel, levelLabel, kitchenLevel as kitchenLevelOf } from '@/lib/level'

export interface GalleryRecipe {
  id: string
  title: string
  description: string | null
  prep_time: string | null
  cook_time: string | null
  servings: number | string | null
  difficulty: string | null
  tags: string[] | null
  photo_url: string | null
  source_url: string | null
  source_name?: string | null
  created_at: string
}

export type GalleryFilters = {
  q: string
  tags: string[]
  difficulty: string | null
  time: TimeFilter
  saved: boolean
  page: number
}

export type TimeFilter = 'any' | '30' | '60'

interface Props {
  recipes: GalleryRecipe[]       // just this page
  total: number                  // matches across all pages
  pageSize: number
  filters: GalleryFilters
  allTags: string[]              // most-used tags, most popular first
  difficulties: string[]
  favoritedIds: string[]
  userId: string | null
}

const TAG_LIMIT = 12

/** The gallery address for a set of filters. Page 1 and empty filters are left out. */
export function galleryHref(pathname: string, f: GalleryFilters): string {
  const p = new URLSearchParams()
  if (f.q.trim()) p.set('q', f.q.trim())
  if (f.tags.length) p.set('tags', f.tags.join(','))
  if (f.difficulty) p.set('level', f.difficulty)
  if (f.time !== 'any') p.set('time', f.time)
  if (f.saved) p.set('saved', '1')
  if (f.page > 1) p.set('page', String(f.page))
  const qs = p.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

/** Page numbers to show: first, last, and two either side of the current one. */
function pageList(current: number, last: number): (number | '…')[] {
  const out: (number | '…')[] = []
  for (let n = 1; n <= last; n++) {
    if (n === 1 || n === last || Math.abs(n - current) <= 2) out.push(n)
    else if (out[out.length - 1] !== '…') out.push('…')
  }
  return out
}

export default function RecipeGallery({ recipes, total, pageSize, filters, allTags, difficulties, favoritedIds, userId }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState(filters.q)
  const [showAllTags, setShowAllTags] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  const favorited = useMemo(() => new Set(favoritedIds), [favoritedIds])
  const lastPage = Math.max(1, Math.ceil(total / pageSize))

  // Any filter change goes back to page 1.
  function go(next: Partial<GalleryFilters>, opts: { replace?: boolean } = {}) {
    const href = galleryHref(pathname, { ...filters, page: 1, ...next })
    startTransition(() => {
      if (opts.replace) router.replace(href, { scroll: false })
      else router.push(href, { scroll: false })
    })
  }

  // Search as you type, waiting until typing pauses.
  useEffect(() => {
    if (query.trim() === filters.q.trim()) return
    const t = setTimeout(() => go({ q: query }, { replace: true }), 450)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const filtersActive = !!filters.q.trim() || filters.tags.length > 0 || !!filters.difficulty || filters.time !== 'any' || filters.saved

  function toggleTag(tag: string) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag]
    go({ tags })
  }

  function clearAll() {
    setQuery('')
    go({ q: '', tags: [], difficulty: null, time: 'any', saved: false })
  }

  // Always show selected tags, even if they'd fall outside the top-N
  const visibleTags = showAllTags
    ? [...new Set([...allTags, ...filters.tags])]
    : [...new Set([...allTags.slice(0, TAG_LIMIT), ...filters.tags])]

  const firstShown = total === 0 ? 0 : (filters.page - 1) * pageSize + 1
  const lastShown = Math.min(filters.page * pageSize, total)

  return (
    <div ref={topRef} style={{ scrollMarginTop: '80px' }}>
      {/* ── Search + filters ─────────────────────────────── */}
      <div style={{ background: 'white', borderRadius: '14px', border: '0.5px solid #E4DACB', padding: '18px 20px', marginBottom: '20px' }}>
        <form
          role="search"
          onSubmit={(e) => { e.preventDefault(); go({ q: query }) }}
          style={{ position: 'relative', marginBottom: '14px' }}
        >
          <svg viewBox="0 0 24 24" fill="none" width="16" height="16" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="#7A7468" strokeWidth="1.8" />
            <path d="M20 20l-3.5-3.5" stroke="#7A7468" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search recipes or ingredients — try “chickpeas” or “chicken lemon”"
            aria-label="Search recipes"
            style={{
              width: '100%', padding: '12px 16px 12px 40px', borderRadius: '10px',
              border: '0.5px solid #E4DACB', fontSize: '14px', outline: 'none',
              color: '#21201D', background: '#F3EDE4', boxSizing: 'border-box',
              fontFamily: 'inherit',
            }}
          />
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'center' }}>
          <FilterGroup label="Time">
            <Chip active={filters.time === 'any'} onClick={() => go({ time: 'any' })}>Any</Chip>
            <Chip active={filters.time === '30'} onClick={() => go({ time: '30' })}>30 min or less</Chip>
            <Chip active={filters.time === '60'} onClick={() => go({ time: '60' })}>1 hour or less</Chip>
          </FilterGroup>

          {/* Always the four kitchen levels, easiest first. Levels with no recipes yet are shown faded. */}
          <FilterGroup label="Level">
            {KITCHEN_LEVELS.map((l) => (
              <span key={l.key} title={l.hint} style={{ opacity: difficulties.includes(l.key) || filters.difficulty === l.key ? 1 : 0.5 }}>
                <Chip active={filters.difficulty === l.key} onClick={() => go({ difficulty: filters.difficulty === l.key ? null : l.key })}>
                  {l.label}
                </Chip>
              </span>
            ))}
          </FilterGroup>

          {userId && (
            <FilterGroup label="Show">
              <Chip active={filters.saved} onClick={() => go({ saved: !filters.saved })}>
                {filters.saved ? '♥ Saved only' : '♡ Saved only'}
              </Chip>
            </FilterGroup>
          )}
        </div>

        {allTags.length > 0 && (
          <div style={{ marginTop: '14px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span style={labelStyle}>Tags</span>
            {visibleTags.map((t) => (
              <Chip key={t} active={filters.tags.includes(t)} onClick={() => toggleTag(t)} small>
                {t}
              </Chip>
            ))}
            {allTags.length > TAG_LIMIT && (
              <button
                type="button"
                onClick={() => setShowAllTags(!showAllTags)}
                style={{ background: 'none', border: 'none', color: '#B85C38', fontSize: '11px', cursor: 'pointer', padding: '4px 6px', fontFamily: 'inherit' }}
              >
                {showAllTags ? 'Fewer tags' : `+${allTags.length - TAG_LIMIT} more`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Result count ─────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', minHeight: '20px' }}>
        <span style={{ fontSize: '13px', color: '#7A7468' }}>
          {pending
            ? 'Searching…'
            : total === 0
              ? 'No recipes'
              : `${total.toLocaleString()} recipe${total === 1 ? '' : 's'}${filtersActive ? ' match' : ' from cooks everywhere'}${lastPage > 1 ? ` · showing ${firstShown}–${lastShown}` : ''}`}
        </span>
        {filtersActive && (
          <button
            type="button"
            onClick={clearAll}
            style={{ background: 'none', border: 'none', color: '#B85C38', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}
          >
            Clear filters
          </button>
        )}
      </div>

      {/* ── No matches ───────────────────────────────────── */}
      {total === 0 && !pending && (
        <div style={{ background: 'white', borderRadius: '14px', padding: '40px 24px', border: '0.5px solid #E4DACB', textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '20px', color: '#21201D', marginBottom: '8px' }}>
            No recipes match
          </div>
          <div style={{ fontSize: '13px', color: '#7A7468', marginBottom: '20px' }}>
            Try fewer words or remove a filter.
          </div>
          {filtersActive && (
            <button
              type="button"
              onClick={clearAll}
              style={{ background: '#5C6B47', color: '#F3EDE4', padding: '10px 20px', borderRadius: '8px', fontSize: '13px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ── Grid ─────────────────────────────────────────── */}
      {recipes.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px', opacity: pending ? 0.55 : 1, transition: 'opacity 0.15s' }}>
          {recipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              favorited={favorited.has(recipe.id)}
              userId={userId}
            />
          ))}
        </div>
      )}

      {/* ── Page numbers ─────────────────────────────────── */}
      {lastPage > 1 && (
        <nav aria-label="Recipe pages" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginTop: '32px' }}>
          <PageLink href={galleryHref(pathname, { ...filters, page: filters.page - 1 })} disabled={filters.page <= 1} label="Previous page">
            ← Prev
          </PageLink>
          {pageList(filters.page, lastPage).map((n, i) =>
            n === '…'
              ? <span key={`gap-${i}`} style={{ color: '#9A9488', fontSize: '13px', padding: '0 4px' }}>…</span>
              : (
                <PageLink key={n} href={galleryHref(pathname, { ...filters, page: n })} current={n === filters.page} label={`Page ${n}`}>
                  {n}
                </PageLink>
              )
          )}
          <PageLink href={galleryHref(pathname, { ...filters, page: filters.page + 1 })} disabled={filters.page >= lastPage} label="Next page">
            Next →
          </PageLink>
        </nav>
      )}
    </div>
  )
}

function PageLink({ href, children, current, disabled, label }: {
  href: string
  children: React.ReactNode
  current?: boolean
  disabled?: boolean
  label: string
}) {
  const style: React.CSSProperties = {
    minWidth: '38px', height: '38px', padding: '0 12px', boxSizing: 'border-box',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: '8px', fontSize: '13px', fontWeight: 500, textDecoration: 'none',
    border: `0.5px solid ${current ? '#5C6B47' : '#C9C4B8'}`,
    background: current ? '#5C6B47' : 'white',
    color: current ? '#F3EDE4' : '#5C6B47',
    opacity: disabled ? 0.4 : 1,
  }
  if (disabled) return <span aria-disabled="true" style={style}>{children}</span>
  if (current) return <span aria-current="page" aria-label={label} style={style}>{children}</span>
  return <Link href={href} aria-label={label} style={style}>{children}</Link>
}

// ── Pieces ─────────────────────────────────────────────────

const labelStyle: React.CSSProperties = {
  fontSize: '10px', color: '#7A7468', textTransform: 'uppercase',
  letterSpacing: '0.06em', marginRight: '4px',
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
      <span style={labelStyle}>{label}</span>
      {children}
    </div>
  )
}

function Chip({ active, onClick, children, small }: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  small?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        background: active ? '#5C6B47' : '#F3EDE4',
        color: active ? '#F3EDE4' : '#5C6B47',
        border: `0.5px solid ${active ? '#5C6B47' : '#E4DACB'}`,
        borderRadius: '20px',
        padding: small ? '3px 10px' : '5px 12px',
        fontSize: small ? '11px' : '12px',
        cursor: 'pointer',
        fontFamily: 'inherit',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  )
}

function RecipeCard({ recipe, favorited, userId }: { recipe: GalleryRecipe; favorited: boolean; userId: string | null }) {
  const credit = getCredit(recipe.source_url, recipe.source_name)
  return (
    <Link href={`/recipes/${recipe.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
      <div style={{ background: 'white', borderRadius: '14px', overflow: 'hidden', border: '0.5px solid #E4DACB', cursor: 'pointer', height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <FavoriteButton
          recipeId={recipe.id}
          initialFavorited={favorited}
          userId={userId}
          variant="card"
        />
        <div style={{ width: '100%', height: '160px', background: '#5C6B47', position: 'relative', overflow: 'hidden' }}>
          <RecipePhoto src={recipe.photo_url} alt={recipe.title} seed={recipe.id} width={600} />
        </div>
        <div style={{ padding: '16px 18px 18px', flex: 1, display: 'flex', flexDirection: 'column' }}>
          {recipe.tags && recipe.tags.length > 0 && (
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' }}>
              {recipe.tags.slice(0, 2).map((tag, i) => (
                <span key={i} style={{ background: '#F3EDE4', color: '#5C6B47', fontSize: '9px', padding: '2px 8px', borderRadius: '20px' }}>
                  {tag}
                </span>
              ))}
            </div>
          )}
          <h2 style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '18px', color: '#21201D', fontWeight: '400', marginBottom: '6px', lineHeight: '1.3' }}>
            {recipe.title}
          </h2>
          {recipe.description && (
            <p style={{ fontSize: '12px', color: '#5A564D', lineHeight: '1.5', marginBottom: '12px', flex: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {recipe.description}
            </p>
          )}
          {credit && (
            <div style={{ fontSize: '11px', color: '#B85C38', marginBottom: '8px', marginTop: 'auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              ↗ {credit.name ? <>by {credit.name} · {credit.site}</> : credit.site}
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: '12px', rowGap: '2px', fontSize: '11px', color: '#7A7468', marginTop: credit ? 0 : 'auto' }}>
            {recipe.prep_time && <span>Prep {recipe.prep_time}</span>}
            {recipe.cook_time && <span>Cook {recipe.cook_time}</span>}
            {recipe.servings && <span>Serves {recipe.servings}</span>}
            {levelLabel(kitchenLevelOf(recipe.difficulty)) && <span>{displayLevel(recipe.difficulty)}</span>}
          </div>
        </div>
      </div>
    </Link>
  )
}
