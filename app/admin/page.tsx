// app/admin/page.tsx
// Admin dashboard. Access is checked on the server: you must be signed in
// with an account whose profiles.is_admin is true. There is no password in
// the browser code any more, and the waitlist is read with the admin's own
// session (the database only lets admins read it).
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AdminCreditBackfill from '@/components/AdminCreditBackfill'

export const dynamic = 'force-dynamic'

const card = { background: '#3B6D11', borderRadius: '12px', padding: '20px', border: '0.5px solid #639922' } as const
const label = { fontSize: '11px', color: '#97C459', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.06em' } as const
const big = { fontFamily: 'Georgia, serif', fontSize: '36px', color: '#EAF3DE', fontWeight: 400 } as const
const th = { padding: '10px 20px', textAlign: 'left', fontSize: '10px', color: '#639922', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 } as const

export default async function AdminPage() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll() {
          // Server Components can't write cookies; this page only reads the session.
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/signin')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (!profile?.is_admin) {
    return (
      <div style={{ minHeight: '100vh', background: '#27500A', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{ ...card, width: '340px', textAlign: 'center' }}>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: '22px', fontStyle: 'italic', color: '#C0DD97', marginBottom: '8px' }}>Mise en Place</div>
          <div style={{ fontSize: '13px', color: '#EAF3DE', marginBottom: '20px' }}>This page is for site admins only.</div>
          <Link href="/recipes" style={{ fontSize: '13px', color: '#C0DD97' }}>Back to recipes</Link>
        </div>
      </div>
    )
  }

  const [{ data: entries }, { count: memberCount }, { count: recipeCount }] = await Promise.all([
    supabase.from('waitlist').select('id, email, created_at').order('created_at', { ascending: false }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('recipes').select('id', { count: 'exact', head: true }).eq('visibility', 'public'),
  ])
  const waitlist = entries ?? []

  return (
    <div style={{ minHeight: '100vh', background: '#27500A', padding: '40px 24px' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <div style={{ marginBottom: '32px' }}>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: '20px', fontStyle: 'italic', color: '#C0DD97' }}>Mise en Place</div>
          <div style={{ fontSize: '11px', color: '#639922' }}>Admin dashboard · signed in as {user.email}</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' }}>
          <div style={card}><div style={label}>Members</div><div style={big}>{memberCount ?? '–'}</div></div>
          <div style={card}><div style={label}>Public recipes</div><div style={big}>{recipeCount ?? '–'}</div></div>
          <div style={card}><div style={label}>Waitlist</div><div style={big}>{waitlist.length}</div></div>
        </div>

        <AdminCreditBackfill />

        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '0.5px solid #27500A', fontFamily: 'Georgia, serif', fontSize: '16px', fontStyle: 'italic', color: '#C0DD97' }}>
            Waitlist signups
          </div>
          {waitlist.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#97C459', fontStyle: 'italic' }}>No waitlist signups.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#27500A' }}>
                  <th style={th}>Email</th>
                  <th style={th}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {waitlist.map((e) => (
                  <tr key={e.id} style={{ borderTop: '0.5px solid #27500A' }}>
                    <td style={{ padding: '12px 20px', fontSize: '13px', color: '#EAF3DE' }}>{e.email}</td>
                    <td style={{ padding: '12px 20px', fontSize: '12px', color: '#97C459' }}>
                      {new Date(e.created_at).toLocaleString('en-CA', { timeZone: 'America/Vancouver' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
