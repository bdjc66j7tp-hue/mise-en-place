// components/RecipeGallery.tsx
// Searchable, filterable recipe grid for /recipes.
// The page (server component) fetches the public recipes once; all searching
// and filtering happens here in the browser, so it's instant as you type.
'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import FavoriteButton from '@/components/FavoriteButton'
import { totalMinutes } from '@/lib/time'
import { getCredit } from '@/lib/credit'

export interface GalleryRecipe {
  id: string
  title: string
  description: string | null
  prep_time: string | null
  cook_time: string | null
  servings: number | null
  difficulty: string | null
  tags: string[] | null
  ingredients: string[] | null
  photo_url: string | null
  source_url: string | null
  source_name?: string | null
  created_at: string
}

interface Props {
  recipes: GalleryRecipe[]
  favoritedIds: string[]
  userId: string | null
}

type TimeFilter = 'any' | '30' | '60'

const TAG_LIMIT = 12

// Cards shown at first, and added each time "Show more" is tapped.
const PAGE_SIZE = 24

// Lower-case, strip accents, so "sauté" matches "saute"
function normalise(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export default function RecipeGallery({ recipes, favoritedIds, userId }: Props) {
  const [query, setQuery] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [difficulty, setDifficulty] = useState<string | null>(null)
  const [time, setTime] = useState<TimeFilter>('any')
  const [savedOnly, setSavedOnly] = useState(false)
  const [showAllTags, setShowAllTags] = useState(false)
  const [shown, setShown] = useState(PAGE_SIZE)

  const favorited = useMemo(() => new Set(favoritedIds), [favoritedIds])

  // Pre-compute a searchable text blob + total time for each recipe once
  const indexed = useMemo(() => recipes.map((r) => ({
    recipe: r,
    haystack: normalise([
      r.title,
      r.description ?? '',
      r.source_name ?? '',
      ...(r.tags ?? []),
      ...(r.ingredients ?? []),
    ].join(' \n ')),
    tags: (r.tags ?? []).map((t) => t.toLowerCase().trim()).filter(Boolean),
    difficulty: r.difficulty ? r.difficulty.toLowerCase().trim() : null,
    minutes: totalMinutes(r.prep_time, r.cook_time),
  })), [recipes])

  // Tags ordered by how many recipes use them
  const allTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of indexed) for (const t of new Set(r.tags)) counts.set(t, (counts.get(t) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t)
  }, [indexed])

  const difficulties = useMemo(() => {
    const order = ['easy', 'medium', 'intermediate', 'hard', 'advanced']
    const set = new Set(indexed.map((r) => r.difficulty).filter((d): d is string => !!d))
    return [...set].sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b)
    })
  }, [indexed])

  const results = useMemo(() => {
    const words = normalise(query).split(/\s+/).filter(Boolean)
    return indexed.filter((r) => {
      if (words.length && !words.every((w) => r.haystack.includes(w))) return false
      if (selectedTags.length && !selectedTags.every((t) => r.tags.includes(t))) return false
      if (difficulty && r.difficulty !== difficulty) return false
      if (time !== 'any' && (r.minutes === null || r.minutes > Number(time))) return false
      if (savedOnly && !favorited.has(r.recipe.id)) return false
      return true
    }).map((r) => r.recipe)
  }, [indexed, query, selectedTags, difficulty, time, savedOnly, favorited])

  // Start back at the first page whenever the search or filters change.
  const filterKey = [query, selectedTags.join('|'), difficulty, time, savedOnly].join('~')
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    setShown(PAGE_SIZE)
  }
  const visibleResults = results.slice(0, shown)

  const filtersActive = !!query.trim() || selectedTags.length > 0 || !!difficulty || time !== 'any' || savedOnly

  function toggleTag(tag: string) {
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag])
  }

  function clearAll() {
    setQuery('')
    setSelectedTags([])
    setDifficulty(null)
    setTime('any')
    setSavedOnly(false)
  }

  // Always show selected tags, even if they'd fall outside the top-N
  const visibleTags = showAllTags
    ? allTags
    : [...new Set([...allTags.slice(0, TAG_LIMIT), ...selectedTags])]

  return (
    <div>
      {/* ── Search + filters ─────────────────────────────── */}
      <div style={{ background: 'white', borderRadius: '14px', border: '0.5px solid #E4DACB', padding: '18px 20px', marginBottom: '20px' }}>
        <div style={{ position: 'relative', marginBottom: '14px' }}>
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
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'center' }}>
          <FilterGroup label="Time">
            <Chip active={time === 'any'} onClick={() => setTime('any')}>Any</Chip>
            <Chip active={time === '30'} onClick={() => setTime('30')}>30 min or less</Chip>
            <Chip active={time === '60'} onClick={() => setTime('60')}>1 hour or less</Chip>
          </FilterGroup>

          {difficulties.length > 0 && (
            <FilterGroup label="Difficulty">
              {difficulties.map((d) => (
                <Chip key={d} active={difficulty === d} onClick={() => setDifficulty(difficulty === d ? null : d)}>
                  {capitalise(d)}
                </Chip>
              ))}
            </FilterGroup>
          )}

          {userId && (
            <FilterGroup label="Show">
              <Chip active={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
                {savedOnly ? '♥ Saved only' : '♡ Saved only'}
              </Chip>
            </FilterGroup>
          )}
        </div>

        {allTags.length > 0 && (
          <div style={{ marginTop: '14px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span style={labelStyle}>Tags</span>
            {visibleTags.map((t) => (
              <Chip key={t} active={selectedTags.includes(t)} onClick={() => toggleTag(t)} small>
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
          {filtersActive
            ? `${results.length} of ${recipes.length} recipe${recipes.length === 1 ? '' : 's'}`
            : `${recipes.length} recipe${recipes.length === 1 ? '' : 's'} from cooks everywhere`}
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
      {results.length === 0 && (
        <div style={{ background: 'white', borderRadius: '14px', padding: '40px 24px', border: '0.5px solid #E4DACB', textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '20px', color: '#21201D', marginBottom: '8px' }}>
            No recipes match
          </div>
          <div style={{ fontSize: '13px', color: '#7A7468', marginBottom: '20px' }}>
            Try fewer words or remove a filter.
          </div>
          <button
            type="button"
            onClick={clearAll}
            style={{ background: '#5C6B47', color: '#F3EDE4', padding: '10px 20px', borderRadius: '8px', fontSize: '13px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Clear filters
          </button>
        </div>
      )}

      {/* ── Grid ─────────────────────────────────────────── */}
      {results.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px' }}>
          {visibleResults.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              favorited={favorited.has(recipe.id)}
              userId={userId}
            />
          ))}
        </div>
      )}

      {results.length > shown && (
        <div style={{ textAlign: 'center', marginTop: '28px' }}>
          <button
            onClick={() => setShown((n) => n + PAGE_SIZE)}
            style={{ background: 'white', color: '#5C6B47', border: '0.5px solid #C9C4B8', borderRadius: '8px', padding: '11px 22px', fontSize: '13px', fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Show more recipes ({results.length - shown} more)
          </button>
        </div>
      )}
    </div>
  )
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
  const hasPhoto = !!recipe.photo_url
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
          {hasPhoto ? (
            <img
              src={recipe.photo_url!}
              alt={recipe.title}
              loading="lazy"
              decoding="async"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" fill="none" width="36" height="36">
                <rect x="3" y="5" width="18" height="14" rx="2" stroke="#F3EDE4" strokeWidth="1.5"/>
                <circle cx="8" cy="10" r="2" stroke="#F3EDE4" strokeWidth="1.5"/>
                <path d="M3 16l5-4 4 3 3-4 6 5" stroke="#F3EDE4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          )}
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
          <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: '#7A7468', marginTop: credit ? 0 : 'auto' }}>
            {recipe.prep_time && <span>Prep {recipe.prep_time}</span>}
            {recipe.cook_time && <span>Cook {recipe.cook_time}</span>}
            {recipe.servings && <span>Serves {recipe.servings}</span>}
          </div>
        </div>
      </div>
    </Link>
  )
}
