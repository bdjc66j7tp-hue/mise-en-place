// lib/admin.ts — the admin check used by every admin page, action and export.
//
// Pages show "admins only" when this returns { ok: false }. The database
// checks again inside every admin function, so the data is protected twice.
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { SupabaseClient, User } from '@supabase/supabase-js'

export type AdminContext =
  | { ok: true; supabase: SupabaseClient; user: User }
  | { ok: false; reason: 'signed-out' | 'not-admin'; supabase: SupabaseClient }

export async function getAdmin(): Promise<AdminContext> {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch {
            // Server Components can't write cookies; reading the session still works.
          }
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, reason: 'signed-out', supabase }

  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (!profile?.is_admin) return { ok: false, reason: 'not-admin', supabase }

  return { ok: true, supabase, user }
}

export const VANCOUVER = 'America/Vancouver'

export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-CA', {
    timeZone: VANCOUVER,
    year: 'numeric', month: 'short', day: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  })
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'never'
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`
  return fmtDate(iso)
}

/** Text for one CSV cell: quoted, with formulas neutralised so spreadsheets don't run them. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds < 1) return '0s'
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return m ? `${m}m ${s}s` : `${s}s`
}

export function describeChange(a: { action: string; target_type: string; details: Record<string, unknown> | null }): string {
  if (a.action === 'delete') return `Deleted a ${a.target_type}`
  const fields = Object.keys(a.details ?? {}).filter((k) => k !== 'updated_at')
  return `Changed ${a.target_type}: ${fields.map((f) => f.replace(/_/g, ' ')).join(', ') || 'no visible fields'}`
}
