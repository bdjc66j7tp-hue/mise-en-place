'use client'
// components/VisitTracker.tsx — counts anonymous page views and time on page
// for the admin Visitors tab. Uses a random id kept in this browser; no
// names or emails. Visitors with "Do Not Track" turned on aren't counted.
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

function randomId(): string {
  return (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`)
}

function stored(storage: Storage, key: string): string {
  try {
    let v = storage.getItem(key)
    if (!v) { v = randomId(); storage.setItem(key, v) }
    return v
  } catch {
    return randomId()
  }
}

export default function VisitTracker() {
  const pathname = usePathname()
  const view = useRef<{ id: number | null; visitor: string; activeMs: number; since: number | null }>({ id: null, visitor: '', activeMs: 0, since: null })

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return
    if (navigator.doNotTrack === '1') return

    const visitor = stored(localStorage, 'mep_visitor')
    const session = stored(sessionStorage, 'mep_session')
    const firstReferrer = sessionStorage.getItem('mep_ref_sent') ? '' : document.referrer
    try { sessionStorage.setItem('mep_ref_sent', '1') } catch { /* ignore */ }

    const v = view.current
    v.id = null; v.visitor = visitor; v.activeMs = 0
    v.since = document.visibilityState === 'visible' ? Date.now() : null

    let cancelled = false
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'view', visitor, session, path: pathname, referrer: firstReferrer }),
      keepalive: true,
    }).then((r) => (r.ok && r.status === 200 ? r.json() : null)).then((j) => {
      if (!cancelled && j?.id) v.id = j.id
    }).catch(() => {})

    const sendTime = () => {
      if (v.since) { v.activeMs += Date.now() - v.since; v.since = Date.now() }
      const seconds = Math.round(v.activeMs / 1000)
      if (!v.id || seconds < 1) return
      const payload = JSON.stringify({ type: 'time', visitor: v.visitor, id: v.id, seconds })
      if (!navigator.sendBeacon?.('/api/track', new Blob([payload], { type: 'application/json' }))) {
        fetch('/api/track', { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {})
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        sendTime()
        v.since = null
      } else {
        v.since = Date.now()
      }
    }
    const heartbeat = setInterval(() => { if (document.visibilityState === 'visible') sendTime() }, 30000)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', sendTime)

    return () => {
      cancelled = true
      sendTime()                 // leaving this page for another one on the site
      clearInterval(heartbeat)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', sendTime)
    }
  }, [pathname])

  return null
}
