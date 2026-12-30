'use client'
// components/RecipePhoto.tsx
//
// Shows a recipe's photo. If the recipe has no photo, or its photo fails to
// load (for example a blog that blocks hotlinking), it shows a warm kitchen
// stock photo with a "Photo coming soon" tag instead of an empty green box.
// The same recipe always gets the same kitchen photo.
import { useState } from 'react'

// Free kitchen photos from Unsplash (Unsplash License: free to use, no credit required).
const KITCHEN_PHOTOS = [
  'https://images.unsplash.com/photo-1766596663327-b932edfe968b', // tomatoes, eggs and herbs on a counter
  'https://images.unsplash.com/photo-1779240564443-cd08c849d968', // chopping greens on a board
  'https://images.unsplash.com/photo-1791228064866-68d3082a30a7', // apples in a blue bowl
  'https://images.unsplash.com/photo-1776921712094-f7884c0d8c3e', // red onion and knife
  'https://images.unsplash.com/photo-1768039049578-8b3d5cc4e8db', // bright white kitchen counter
]

export function kitchenPhotoFor(seed: string, width = 800): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  const base = KITCHEN_PHOTOS[h % KITCHEN_PHOTOS.length]
  return `${base}?w=${width}&q=70&auto=format&fit=crop`
}

type Props = {
  src: string | null | undefined
  alt: string
  seed: string                 // usually the recipe id
  tag?: string | null          // label on the placeholder; null hides it
  lazy?: boolean
  width?: number               // stock photo width to request
  children?: React.ReactNode   // extra content laid over the placeholder (e.g. "Add photo")
}

export default function RecipePhoto({ src, alt, seed, tag = 'Photo coming soon', lazy = true, width = 800, children }: Props) {
  const [broken, setBroken] = useState(false)
  const showReal = !!src && !broken

  if (showReal) {
    return (
      <img
        src={src!}
        alt={alt}
        loading={lazy ? 'lazy' : undefined}
        decoding="async"
        onError={() => setBroken(true)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    )
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <img
        src={kitchenPhotoFor(seed, width)}
        alt=""
        aria-hidden="true"
        loading={lazy ? 'lazy' : undefined}
        decoding="async"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(0.85)' }}
      />
      {/* Soft darkening so the tag and any overlay text stay readable */}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(33,32,29,0.05) 30%, rgba(33,32,29,0.55) 100%)' }} />
      {tag && (
        <span style={{
          position: 'absolute', left: '10px', bottom: '10px',
          display: 'inline-flex', alignItems: 'center', gap: '5px',
          background: 'rgba(243,237,228,0.92)', color: '#21201D',
          fontSize: '10px', fontWeight: 500, letterSpacing: '0.04em',
          padding: '4px 10px', borderRadius: '20px',
        }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#5C6B47" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          {tag}
        </span>
      )}
      {children && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center' }}>
          {children}
        </div>
      )}
    </div>
  )
}
