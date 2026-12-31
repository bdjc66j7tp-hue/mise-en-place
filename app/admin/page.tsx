// app/admin/page.tsx — the admin dashboard.
//
// Tabs (?tab=…): Overview, Members, Email sign-ups, Recipes, Visitors,
// Admin log, Tools. Only accounts with profiles.is_admin can see it; the
// database checks again inside every admin function.
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import AdminCreditBackfill from '@/components/AdminCreditBackfill'
import Pagination from '@/components/Pagination'
import { getAdmin, fmtDate, timeAgo, formatDuration, describeChange } from '@/lib/admin'
import { levelLabel, kitchenLevel } from '@/lib/level'
import { C, Shell, Stat, Section, Bars, Empty, NotAdmin, thStyle, tdStyle, buttonStyle, inputStyle } from '@/components/admin/ui'
import VisitorsTab from './VisitorsTab'
import { checkPhotos } from '@/lib/photoCheck'

export const dynamic = 'force-dynamic'
export const maxDuration = 60   // the broken-photo check can take a little while
export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } }

type SP = Promise<Record<string, string | string[] | undefined>>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

export default async function AdminPage({ searchParams }: { searchParams: SP }) {
  const admin = await getAdmin()
  if (!admin.ok) {
    if (admin.reason === 'signed-out') redirect('/signin')
    return <NotAdmin />
  }
  const sp = await searchParams
  const tab = one(sp.tab) || 'overview'
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1)

  return (
    <Shell email={admin.user.email ?? ''} active={tab}>
      {tab === 'overview' && <Overview />}
      {tab === 'members' && <Members q={one(sp.q)} page={page} />}
      {tab === 'signups' && <Signups page={page} />}
      {tab === 'recipes' && (one(sp.show) === 'broken-photo'
        ? <BrokenPhotos />
        : <Recipes show={one(sp.show) || 'all'} q={one(sp.q)} page={page} />)}
      {tab === 'visitors' && <VisitorsTab days={parseInt(one(sp.days), 10) || 30} />}
      {tab === 'log' && <Log page={page} />}
      {tab === 'tools' && <Tools />}
    </Shell>
  )
}

function SetupNeeded({ what }: { what: string }) {
  return (
    <Section title="One more Supabase step">
      <p style={{ fontSize: '13px', color: C.text, margin: 0 }}>
        {what} needs the admin database update (migration {"0008"}) to be run in Supabase first.
      </p>
    </Section>
  )
}

// ── Overview ───────────────────────────────────────────────────
type Overview = {
  members: { total: number; today: number; week: number; month: number; active_week: number; public_profiles: number }
  waitlist: { total: number; week: number }
  recipes: { total: number; public: number; private: number; draft: number; week: number; no_photo: number; no_level: number; by_source: Record<string, number> }
  engagement: { hearts_total: number; hearts_week: number; comments_total: number; comments_week: number; imports_week: number; meal_plans_week: number }
  daily: { day: string; signups: number; recipes: number; hearts: number; waitlist: number }[]
  top_saved: { id: string; title: string; hearts: number }[]
  most_active: { id: string; display_name: string | null; recipes: number; hearts: number; comments: number }[]
}

async function Overview() {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const [{ data, error }, { data: visits }] = await Promise.all([
    admin.supabase.rpc('admin_overview'),
    admin.supabase.rpc('admin_visitor_summary', { p_days: 7 }),
  ])
  if (error || !data) return <SetupNeeded what="The overview" />
  const o = data as Overview
  const v = visits as { visits: number; visitors: number; avg_seconds: number; top_countries: { name: string; n: number }[] } | null
  const day = (k: 'signups' | 'recipes' | 'hearts' | 'waitlist') => o.daily.map((d) => ({ day: d.day.slice(5), value: d[k] }))

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <Stat label="Members" value={o.members.total} sub={`+${o.members.today} today · +${o.members.week} this week · +${o.members.month} this month`} />
        <Stat label="Active this week" value={o.members.active_week} sub="members who signed in" />
        <Stat label="Email sign-ups" value={o.waitlist.total} sub={`+${o.waitlist.week} this week`} />
        <Stat label="Recipes" value={o.recipes.total} sub={`${o.recipes.public} public · ${o.recipes.draft} drafts · ${o.recipes.private} private · +${o.recipes.week} this week`} />
        <Stat label="Visitors (7 days)" value={v?.visitors ?? '—'} sub={v ? `${v.visits} visits · ${formatDuration(v.avg_seconds)} average` : 'Starts counting once visit tracking is live'} />
        <Stat label="Engagement (7 days)" value={o.engagement.hearts_week + o.engagement.comments_week} sub={`${o.engagement.hearts_week} hearts · ${o.engagement.comments_week} comments · ${o.engagement.imports_week} imports · ${o.engagement.meal_plans_week} meal plans`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '0 20px' }}>
        <Section title="New members per day"><Bars data={day('signups')} /></Section>
        <Section title="Recipes added per day"><Bars data={day('recipes')} color="#F4C76B" /></Section>
        <Section title="Hearts per day"><Bars data={day('hearts')} color="#F29E8E" /></Section>
        <Section title="Email sign-ups per day"><Bars data={day('waitlist')} color="#9AD0F5" /></Section>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '0 20px' }}>
        <Section title="Most-saved recipes" flush>
          {o.top_saved.length === 0 ? <Empty>No hearts yet.</Empty> : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <tbody>
                {o.top_saved.map((r) => (
                  <tr key={r.id}>
                    <td style={tdStyle}><Link href={`/recipes/${r.id}`} style={{ color: C.text }}>{r.title}</Link></td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: C.soft }}>♥ {r.hearts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
        <Section title="Most active members" flush>
          {o.most_active.length === 0 ? <Empty>No activity yet.</Empty> : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <tbody>
                {o.most_active.map((m) => (
                  <tr key={m.id}>
                    <td style={tdStyle}><Link href={`/admin/members/${m.id}`} style={{ color: C.text }}>{m.display_name || 'Unnamed member'}</Link></td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: C.soft, whiteSpace: 'nowrap' }}>{m.recipes} recipes · {m.hearts} ♥ · {m.comments} comments</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '0 20px' }}>
        <Section title="Where recipes come from">
          {Object.entries(o.recipes.by_source).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: C.text, padding: '4px 0' }}>
              <span>{k}</span><span style={{ color: C.soft }}>{n}</span>
            </div>
          ))}
        </Section>
        <Section title="Needs attention">
          <div style={{ fontSize: '13px', color: C.text, lineHeight: 1.9 }}>
            <div><Link href="/admin?tab=recipes&show=no-photo" style={{ color: C.text }}>{o.recipes.no_photo} public recipes without a photo</Link></div>
            <div><Link href="/admin?tab=recipes&show=broken-photo" style={{ color: C.text }}>Check for photos that won&rsquo;t load →</Link></div>
            <div><Link href="/admin?tab=recipes&show=no-level" style={{ color: C.text }}>{o.recipes.no_level} public recipes without a level</Link></div>
            <div><Link href="/admin?tab=recipes&show=draft" style={{ color: C.text }}>{o.recipes.draft} drafts waiting to be published</Link></div>
            {v && v.top_countries?.length > 0 && (
              <div style={{ marginTop: '8px', color: C.soft }}>Top countries this week: {v.top_countries.slice(0, 5).map((c) => `${c.name} (${c.n})`).join(', ')}</div>
            )}
          </div>
        </Section>
      </div>
    </>
  )
}

// ── Members ────────────────────────────────────────────────────
type MemberRow = {
  id: string; email: string; display_name: string | null; joined: string; last_visit: string | null
  sign_in_method: string; is_public: boolean; is_admin: boolean
  recipes: number; drafts: number; saved: number; comments: number; total_count: number
}
const MEMBERS_PER_PAGE = 50

async function Members({ q, page }: { q: string; page: number }) {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const { data, error } = await admin.supabase.rpc('admin_members', {
    p_search: q || null, p_limit: MEMBERS_PER_PAGE, p_offset: (page - 1) * MEMBERS_PER_PAGE,
  })
  if (error) return <SetupNeeded what="The members list" />
  const rows = (data ?? []) as MemberRow[]
  const total = rows[0]?.total_count ?? 0
  const href = (n: number) => `/admin?tab=members${q ? `&q=${encodeURIComponent(q)}` : ''}${n > 1 ? `&page=${n}` : ''}`

  return (
    <Section
      title={`Members${q ? ` matching “${q}”` : ''} (${total})`}
      right={
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <form action="/admin" style={{ display: 'flex', gap: '6px' }}>
            <input type="hidden" name="tab" value="members" />
            <input name="q" defaultValue={q} placeholder="Search name or email" style={inputStyle} aria-label="Search members" />
            <button type="submit" style={buttonStyle}>Search</button>
          </form>
          <a href="/admin/export/members" style={buttonStyle}>Download spreadsheet</a>
        </div>
      }
      flush
    >
      {rows.length === 0 ? <Empty>No members found.</Empty> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '820px' }}>
            <thead>
              <tr style={{ background: C.bg }}>
                <th style={thStyle}>Member</th><th style={thStyle}>Email</th><th style={thStyle}>Joined</th>
                <th style={thStyle}>Last visit</th><th style={thStyle}>Signs in with</th>
                <th style={thStyle}>Recipes</th><th style={thStyle}>Drafts</th><th style={thStyle}>Saved</th><th style={thStyle}>Comments</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td style={tdStyle}>
                    <Link href={`/admin/members/${m.id}`} style={{ color: C.text, fontWeight: 500 }}>{m.display_name || 'Unnamed member'}</Link>
                    {m.is_admin && <span style={{ marginLeft: '6px', fontSize: '10px', color: C.warn }}>ADMIN</span>}
                    {!m.is_public && <span style={{ marginLeft: '6px', fontSize: '10px', color: C.soft }}>private</span>}
                  </td>
                  <td style={tdStyle}>{m.email}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{fmtDate(m.joined)}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: C.soft }}>{timeAgo(m.last_visit)}</td>
                  <td style={{ ...tdStyle, color: C.soft }}>{m.sign_in_method === 'google' ? 'Google' : 'Email link'}</td>
                  <td style={tdStyle}>{m.recipes}</td><td style={tdStyle}>{m.drafts}</td><td style={tdStyle}>{m.saved}</td><td style={tdStyle}>{m.comments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ paddingBottom: '20px' }}>
        <Pagination page={page} lastPage={Math.max(1, Math.ceil(total / MEMBERS_PER_PAGE))} hrefFor={href} label="Member pages" />
      </div>
    </Section>
  )
}

// ── Email sign-ups ─────────────────────────────────────────────
const SIGNUPS_PER_PAGE = 100

async function Signups({ page }: { page: number }) {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const from = (page - 1) * SIGNUPS_PER_PAGE
  const { data, count } = await admin.supabase
    .from('waitlist').select('id, email, created_at', { count: 'exact' })
    .order('created_at', { ascending: false }).range(from, from + SIGNUPS_PER_PAGE - 1)
  const rows = data ?? []
  const total = count ?? rows.length
  return (
    <Section title={`Email sign-ups (${total})`} right={<a href="/admin/export/signups" style={buttonStyle}>Download spreadsheet</a>} flush>
      {rows.length === 0 ? <Empty>No email sign-ups yet.</Empty> : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr style={{ background: C.bg }}><th style={thStyle}>Email</th><th style={thStyle}>Signed up</th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}><td style={tdStyle}>{e.email}</td><td style={{ ...tdStyle, color: C.soft }}>{fmtDate(e.created_at, true)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <div style={{ paddingBottom: '20px' }}>
        <Pagination page={page} lastPage={Math.max(1, Math.ceil(total / SIGNUPS_PER_PAGE))} hrefFor={(n) => `/admin?tab=signups${n > 1 ? `&page=${n}` : ''}`} label="Sign-up pages" />
      </div>
    </Section>
  )
}

// ── Recipes ────────────────────────────────────────────────────
const RECIPES_PER_PAGE = 50

async function Recipes({ show, q, page }: { show: string; q: string; page: number }) {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const from = (page - 1) * RECIPES_PER_PAGE
  let query = admin.supabase
    .from('recipes')
    .select('id, title, visibility, created_at, photo_url, source_url, source_name, difficulty, user_id', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, from + RECIPES_PER_PAGE - 1)
  if (show === 'draft' || show === 'private' || show === 'public') query = query.eq('visibility', show)
  if (show === 'no-photo') query = query.eq('visibility', 'public').or('photo_url.is.null,photo_url.eq.')
  if (show === 'no-level') query = query.eq('visibility', 'public').is('difficulty', null)
  if (q) query = query.ilike('title', `%${q.replace(/[%_,()]/g, ' ')}%`)
  const { data, count } = await query
  const rows = data ?? []
  const total = count ?? rows.length

  const ids = [...new Set(rows.map((r) => r.user_id))]
  const { data: people } = ids.length ? await admin.supabase.from('profiles').select('id, display_name').in('id', ids) : { data: [] }
  const name = new Map((people ?? []).map((p) => [p.id, p.display_name as string | null]))

  const filters = [
    ['all', 'All'], ['public', 'Public'], ['draft', 'Drafts'], ['private', 'Private'], ['no-photo', 'No photo'], ['broken-photo', 'Broken photos'], ['no-level', 'No level'],
  ]
  const href = (n: number, s = show) => `/admin?tab=recipes&show=${s}${q ? `&q=${encodeURIComponent(q)}` : ''}${n > 1 ? `&page=${n}` : ''}`

  return (
    <Section
      title={`Recipes (${total})`}
      right={
        <form action="/admin" style={{ display: 'flex', gap: '6px' }}>
          <input type="hidden" name="tab" value="recipes" />
          <input type="hidden" name="show" value={show} />
          <input name="q" defaultValue={q} placeholder="Search titles" style={inputStyle} aria-label="Search recipes" />
          <button type="submit" style={buttonStyle}>Search</button>
        </form>
      }
      flush
    >
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', padding: '12px 20px' }}>
        {filters.map(([k, label]) => (
          <Link key={k} href={href(1, k)} style={{ fontSize: '12px', padding: '5px 12px', borderRadius: '20px', textDecoration: 'none', background: show === k ? C.head : C.bg, color: show === k ? C.bg : C.text }}>{label}</Link>
        ))}
      </div>
      {rows.length === 0 ? <Empty>No recipes here.</Empty> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px' }}>
            <thead>
              <tr style={{ background: C.bg }}>
                <th style={thStyle}>Recipe</th><th style={thStyle}>Added by</th><th style={thStyle}>Status</th>
                <th style={thStyle}>Level</th><th style={thStyle}>Photo</th><th style={thStyle}>From</th><th style={thStyle}>Added</th><th style={thStyle}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={tdStyle}><Link href={`/recipes/${r.id}`} style={{ color: C.text }}>{r.title}</Link></td>
                  <td style={tdStyle}><Link href={`/admin/members/${r.user_id}`} style={{ color: C.soft }}>{name.get(r.user_id) || 'Member'}</Link></td>
                  <td style={{ ...tdStyle, color: r.visibility === 'public' ? C.text : C.warn }}>{r.visibility}</td>
                  <td style={{ ...tdStyle, color: C.soft }}>{levelLabel(kitchenLevel(r.difficulty)) ?? '—'}</td>
                  <td style={tdStyle}>{r.photo_url ? '✓' : <span style={{ color: C.warn }}>missing</span>}</td>
                  <td style={{ ...tdStyle, color: C.soft, maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.source_name || (r.source_url ? safeHost(r.source_url) : 'typed in')}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: C.soft }}>{fmtDate(r.created_at)}</td>
                  <td style={tdStyle}><Link href={`/recipes/${r.id}/edit`} style={{ color: C.head, fontSize: '12px' }}>Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ paddingBottom: '20px' }}>
        <Pagination page={page} lastPage={Math.max(1, Math.ceil(total / RECIPES_PER_PAGE))} hrefFor={(n) => href(n)} label="Recipe pages" />
      </div>
    </Section>
  )
}

function safeHost(u: string): string {
  try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u }
}

// ── Broken photos ──────────────────────────────────────────────
async function BrokenPhotos() {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const rows: { id: string; title: string; photo_url: string; user_id: string; visibility: string }[] = []
  for (let from = 0; ; from += 1000) {
    const { data } = await admin.supabase.from('recipes')
      .select('id, title, photo_url, user_id, visibility')
      .not('photo_url', 'is', null).neq('photo_url', '')
      .order('created_at', { ascending: false }).range(from, from + 999)
    rows.push(...((data ?? []) as typeof rows))
    if (!data || data.length < 1000) break
  }
  const results = await checkPhotos(rows.map((r) => r.photo_url))
  const broken = rows.filter((r) => results.get(r.photo_url)?.ok === false)

  return (
    <Section
      title={`Photos that won’t load (${broken.length} of ${rows.length} checked)`}
      right={<Link href="/admin?tab=recipes&show=broken-photo" style={buttonStyle}>Check again</Link>}
      flush
    >
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', padding: '12px 20px' }}>
        <Link href="/admin?tab=recipes" style={{ fontSize: '12px', color: C.head }}>← All recipes</Link>
      </div>
      <p style={{ fontSize: '12px', color: C.soft, margin: '0 20px 12px' }}>
        Each photo link was just tested the way a visitor&rsquo;s browser loads it. Visitors see a kitchen-shot placeholder for these.
        Click &ldquo;Fix photo&rdquo; to open the recipe, then use &ldquo;Replace photo&rdquo; on the picture to upload a new one.
      </p>
      {broken.length === 0 ? <Empty>Every photo loads. 🎉</Empty> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '640px' }}>
            <thead><tr style={{ background: C.bg }}><th style={thStyle}>Recipe</th><th style={thStyle}>Status</th><th style={thStyle}>Why it fails</th><th style={thStyle}>Photo from</th><th style={thStyle}></th></tr></thead>
            <tbody>
              {broken.map((r) => (
                <tr key={r.id}>
                  <td style={tdStyle}><Link href={`/recipes/${r.id}`} style={{ color: C.text }}>{r.title}</Link></td>
                  <td style={{ ...tdStyle, color: C.soft }}>{r.visibility}</td>
                  <td style={{ ...tdStyle, color: C.warn }}>{results.get(r.photo_url)?.reason}</td>
                  <td style={{ ...tdStyle, color: C.soft }}>{safeHost(r.photo_url)}</td>
                  <td style={tdStyle}><Link href={`/recipes/${r.id}`} style={{ color: C.head, fontSize: '12px' }}>Fix photo</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

// ── Admin log ──────────────────────────────────────────────────
async function Log({ page }: { page: number }) {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const per = 50
  const from = (page - 1) * per
  const { data, count, error } = await admin.supabase
    .from('admin_actions').select('*', { count: 'exact' })
    .order('created_at', { ascending: false }).range(from, from + per - 1)
  if (error) return <SetupNeeded what="The admin log" />
  const rows = data ?? []
  const ids = [...new Set(rows.flatMap((r) => [r.admin_id, r.member_id]).filter(Boolean))]
  const { data: people } = ids.length ? await admin.supabase.from('profiles').select('id, display_name').in('id', ids) : { data: [] }
  const name = new Map((people ?? []).map((p) => [p.id, p.display_name as string | null]))
  return (
    <Section title={`Admin log (${count ?? rows.length})`} flush>
      <p style={{ fontSize: '12px', color: C.soft, margin: '12px 20px' }}>Every change an admin makes to a member&rsquo;s profile, recipes or comments is recorded here automatically.</p>
      {rows.length === 0 ? <Empty>No admin changes yet.</Empty> : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr style={{ background: C.bg }}><th style={thStyle}>When</th><th style={thStyle}>Admin</th><th style={thStyle}>Member</th><th style={thStyle}>What changed</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: C.soft }}>{fmtDate(a.created_at, true)}</td>
                <td style={tdStyle}>{name.get(a.admin_id) || 'Admin'}</td>
                <td style={tdStyle}>{a.member_id ? <Link href={`/admin/members/${a.member_id}`} style={{ color: C.text }}>{name.get(a.member_id) || 'Member'}</Link> : '—'}</td>
                <td style={tdStyle}>{describeChange(a)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div style={{ paddingBottom: '20px' }}>
        <Pagination page={page} lastPage={Math.max(1, Math.ceil((count ?? 0) / per))} hrefFor={(n) => `/admin?tab=log${n > 1 ? `&page=${n}` : ''}`} label="Log pages" />
      </div>
    </Section>
  )
}

// ── Tools ──────────────────────────────────────────────────────
function Tools() {
  return (
    <>
      <Section title="Creator credit backfill">
        <AdminCreditBackfill />
      </Section>
      <Section title="Error monitoring">
        <p style={{ fontSize: '13px', color: C.text, marginTop: 0 }}>
          Errors on the live site are reported to Sentry automatically. To check it&rsquo;s working, send a test error,
          then look for it in Sentry under <em>Issues</em> (it can take a minute to appear).
        </p>
        <a href="/api/admin/test-error" target="_blank" rel="noreferrer" style={buttonStyle}>Send a test error</a>
      </Section>
      <Section title="Exports">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a href="/admin/export/members" style={buttonStyle}>Members spreadsheet</a>
          <a href="/admin/export/signups" style={buttonStyle}>Email sign-ups spreadsheet</a>
          <a href="/admin/export/recipes" style={buttonStyle}>Recipes spreadsheet</a>
        </div>
      </Section>
    </>
  )
}
