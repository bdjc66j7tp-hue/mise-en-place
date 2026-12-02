// components/AdminCreditBackfill.tsx
// Admin-page button that fills in original-creator names for older recipes.
'use client'

import { useState } from 'react'
import Link from 'next/link'

interface Result {
  checked: number
  updated: { title: string; name: string }[]
  notFound: { id: string; title: string }[]
  notAllowed: { title: string }[]
  more: boolean
}

export default function AdminCreditBackfill() {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')

  async function run() {
    setRunning(true); setError(''); setResult(null)
    try {
      const res = await fetch('/api/admin/backfill-credits', { method: 'POST' })
      const data = await res.json()
      if (data.error) setError(data.error)
      else setResult(data)
    } catch {
      setError('Something went wrong. Please try again.')
    }
    setRunning(false)
  }

  return (
    <div style={{ background: '#3B6D11', borderRadius: '12px', border: '0.5px solid #639922', padding: '20px', marginBottom: '32px' }}>
      <div style={{ fontFamily: 'Georgia, serif', fontSize: '16px', fontStyle: 'italic', color: '#C0DD97', marginBottom: '6px' }}>
        Creator credits
      </div>
      <p style={{ fontSize: '12px', color: '#97C459', lineHeight: 1.6, margin: '0 0 14px' }}>
        Looks up the original creator for older recipes (from the original post) so they&apos;re credited by name.
        Safe to run more than once — it only fills in recipes that don&apos;t have a creator yet.
        Requires being signed in to the site with an admin account.
      </p>
      <button
        type="button"
        onClick={run}
        disabled={running}
        style={{ background: '#EAF3DE', color: '#27500A', border: 'none', borderRadius: '10px', padding: '10px 18px', fontSize: '13px', fontWeight: 500, cursor: running ? 'wait' : 'pointer' }}
      >
        {running ? 'Looking up creators… (up to a minute)' : 'Fill in creator names'}
      </button>

      {error && <div style={{ marginTop: '12px', fontSize: '12px', color: '#FADBD8' }}>{error}</div>}

      {result && (
        <div style={{ marginTop: '14px', fontSize: '12px', color: '#EAF3DE', lineHeight: 1.7 }}>
          <div>Checked {result.checked} recipe{result.checked === 1 ? '' : 's'} · credited {result.updated.length}.</div>
          {result.updated.map((u, i) => <div key={i} style={{ color: '#C0DD97' }}>✓ {u.title} — {u.name}</div>)}
          {result.notFound.length > 0 && (
            <div style={{ marginTop: '8px' }}>
              No creator found for these — add one by hand on each recipe&apos;s Edit page:
              {result.notFound.map((n) => (
                <div key={n.id}>• <Link href={`/recipes/${n.id}/edit`} style={{ color: '#EAF3DE' }}>{n.title}</Link></div>
              ))}
            </div>
          )}
          {result.notAllowed.length > 0 && (
            <div style={{ marginTop: '8px', color: '#FADBD8' }}>
              Couldn&apos;t update {result.notAllowed.length} recipe{result.notAllowed.length === 1 ? '' : 's'} added by other members (database permissions).
            </div>
          )}
          {result.more && <div style={{ marginTop: '8px' }}>There are more to check — click the button again.</div>}
        </div>
      )}
    </div>
  )
}
