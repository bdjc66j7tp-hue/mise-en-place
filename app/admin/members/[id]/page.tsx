// app/admin/members/[id]/page.tsx — everything about one member, and tools to help them.
import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getAdmin, fmtDate, timeAgo, describeChange } from '@/lib/admin'
import { C, Shell, Section, Stat, Empty, NotAdmin, thStyle, tdStyle, buttonStyle, inputStyle } from '@/components/admin/ui'
import { setRecipeVisibility, setProfileVisibility, deleteComment } from './actions'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Member · Admin', robots: { index: false, follow: false } }

type Member = {
  account: { id: string; email: string; joined: string; last_visit: string | null; sign_in_method: string; email_confirmed: boolean } | null
  profile: { display_name: string | null; bio: string | null; is_public: boolean; is_admin: boolean; profile_photo_url: string | null; instagram_username: string | null; tiktok_username: string | null; youtube_handle: string | null; website_url: string | null } | null
  recipes: { id: string; title: string; visibility: string; photo_url: string | null; created_at: string; source_url: string | null }[]
  recent_comments: { id: string; content: string; created_at: string; recipe_id: string }[]
  saved_count: number
  usage_week: { imports: number; meal_plans: number }
  admin_history: { action: string; target_type: string; target_id: string; details: Record<string, unknown> | null; created_at: string }[]
}

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin()
  if (!admin.ok) {
    if (admin.reason === 'signed-out') redirect('/signin')
    return <NotAdmin />
  }
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()

  const { data, error } = await admin.supabase.rpc('admin_member', { p_id: id })
  if (error) {
    return <Shell email={admin.user.email ?? ''} active="members"><Section title="One more Supabase step"><p style={{ color: C.text, fontSize: '13px', margin: 0 }}>This page needs the admin database update (migration 0008) to be run in Supabase first.</p></Section></Shell>
  }
  const m = data as Member
  if (!m?.account) notFound()
  const name = m.profile?.display_name || 'Unnamed member'
  const counts = {
    public: m.recipes.filter((r) => r.visibility === 'public').length,
    draft: m.recipes.filter((r) => r.visibility === 'draft').length,
    private: m.recipes.filter((r) => r.visibility === 'private').length,
  }

  return (
    <Shell email={admin.user.email ?? ''} active="members">
      <Link href="/admin?tab=members" style={{ fontSize: '12px', color: C.head }}>← All members</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px', margin: '10px 0 20px' }}>
        <div>
          <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '28px', color: C.text, fontWeight: 400, margin: 0 }}>
            {name}{m.profile?.is_admin && <span style={{ fontSize: '12px', color: C.warn, marginLeft: '10px', verticalAlign: 'middle' }}>ADMIN</span>}
          </h1>
          <div style={{ fontSize: '13px', color: C.soft, marginTop: '4px' }}>{m.account.email}</div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link href={`/cook/${id}`} style={buttonStyle}>View their profile</Link>
          <Link href={`/cook/${id}/edit`} style={buttonStyle}>Edit their profile</Link>
          <a href={`mailto:${m.account.email}`} style={{ ...buttonStyle, background: C.bg, color: C.text, border: `0.5px solid ${C.line}` }}>Email them</a>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <Stat label="Joined" value={<span style={{ fontSize: '20px' }}>{fmtDate(m.account.joined)}</span>} sub={`Signs in with ${m.account.sign_in_method === 'google' ? 'Google' : 'an email link'}${m.account.email_confirmed ? '' : ' · email not confirmed'}`} />
        <Stat label="Last visit" value={<span style={{ fontSize: '20px' }}>{timeAgo(m.account.last_visit)}</span>} />
        <Stat label="Recipes" value={m.recipes.length} sub={`${counts.public} public · ${counts.draft} drafts · ${counts.private} private`} />
        <Stat label="Saved" value={m.saved_count} sub={`${m.recent_comments.length} recent comments`} />
        <Stat label="This week" value={m.usage_week.imports + m.usage_week.meal_plans} sub={`${m.usage_week.imports} imports · ${m.usage_week.meal_plans} meal plans`} />
      </div>

      <Section title="Profile">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px 24px', fontSize: '13px', color: C.text }}>
          <div><span style={{ color: C.soft }}>Bio: </span>{m.profile?.bio || '—'}</div>
          <div><span style={{ color: C.soft }}>Photo: </span>{m.profile?.profile_photo_url ? 'yes' : 'none'}</div>
          <div><span style={{ color: C.soft }}>Instagram: </span>{m.profile?.instagram_username || '—'}</div>
          <div><span style={{ color: C.soft }}>TikTok: </span>{m.profile?.tiktok_username || '—'}</div>
          <div><span style={{ color: C.soft }}>YouTube: </span>{m.profile?.youtube_handle || '—'}</div>
          <div><span style={{ color: C.soft }}>Website: </span>{m.profile?.website_url || '—'}</div>
        </div>
        <form action={setProfileVisibility.bind(null, id)} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: C.soft }}>Profile is</span>
          <select name="is_public" defaultValue={String(!!m.profile?.is_public)} style={inputStyle} aria-label="Profile visibility">
            <option value="true">Public</option>
            <option value="false">Private</option>
          </select>
          <button type="submit" style={buttonStyle}>Save</button>
        </form>
      </Section>

      <Section title={`Recipes (${m.recipes.length})`} flush>
        {m.recipes.length === 0 ? <Empty>No recipes yet.</Empty> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '640px' }}>
              <thead><tr style={{ background: C.bg }}><th style={thStyle}>Recipe</th><th style={thStyle}>Added</th><th style={thStyle}>Photo</th><th style={thStyle}>Status</th><th style={thStyle}></th></tr></thead>
              <tbody>
                {m.recipes.map((r) => (
                  <tr key={r.id}>
                    <td style={tdStyle}><Link href={`/recipes/${r.id}`} style={{ color: C.text }}>{r.title}</Link></td>
                    <td style={{ ...tdStyle, color: C.soft, whiteSpace: 'nowrap' }}>{fmtDate(r.created_at)}</td>
                    <td style={tdStyle}>{r.photo_url ? '✓' : <span style={{ color: C.warn }}>missing</span>}</td>
                    <td style={tdStyle}>
                      <form action={setRecipeVisibility.bind(null, id, r.id)} style={{ display: 'flex', gap: '6px' }}>
                        <select name="visibility" defaultValue={r.visibility} style={{ ...inputStyle, padding: '5px 8px', fontSize: '12px' }} aria-label={`Status of ${r.title}`}>
                          <option value="public">Public</option>
                          <option value="private">Private</option>
                          <option value="draft">Draft</option>
                        </select>
                        <button type="submit" style={{ ...buttonStyle, padding: '5px 10px' }}>Save</button>
                      </form>
                    </td>
                    <td style={tdStyle}><Link href={`/recipes/${r.id}/edit`} style={{ color: C.head, fontSize: '12px' }}>Edit recipe</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Recent comments" flush>
        {m.recent_comments.length === 0 ? <Empty>No comments.</Empty> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {m.recent_comments.map((c) => (
                <tr key={c.id}>
                  <td style={tdStyle}>{c.content}</td>
                  <td style={{ ...tdStyle, color: C.soft, whiteSpace: 'nowrap' }}><Link href={`/recipes/${c.recipe_id}`} style={{ color: C.soft }}>{fmtDate(c.created_at)}</Link></td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <form action={deleteComment.bind(null, id, c.id)}>
                      <button type="submit" style={{ ...buttonStyle, background: 'transparent', color: C.warn, border: `0.5px solid ${C.warn}`, padding: '4px 10px' }}>Remove</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Admin changes to this member" flush>
        {m.admin_history.length === 0 ? <Empty>No admin changes.</Empty> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {m.admin_history.map((a, i) => (
                <tr key={i}>
                  <td style={{ ...tdStyle, color: C.soft, whiteSpace: 'nowrap' }}>{fmtDate(a.created_at, true)}</td>
                  <td style={tdStyle}>{describeChange(a)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </Shell>
  )
}
