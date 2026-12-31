// app/admin/VisitorsTab.tsx — anonymous visit stats recorded by the site itself.
import Link from 'next/link'
import { getAdmin, formatDuration } from '@/lib/admin'
import { C, Stat, Section, Bars, Empty, thStyle, tdStyle } from '@/components/admin/ui'

type Row = { name: string; n: number; avg_seconds?: number }
type Summary = {
  days: number; views: number; visits: number; visitors: number; member_views: number
  avg_seconds: number; pages_per_visit: number
  daily: { day: string; visitors: number; views: number }[]
  top_countries: Row[]; top_regions: Row[]; top_cities: Row[]; top_pages: Row[]; referrers: Row[]; devices: Row[]
}

function List({ rows, unit = 'visitors', empty = 'Nothing yet.' }: { rows: Row[]; unit?: string; empty?: string }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  const max = Math.max(...rows.map((r) => r.n), 1)
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <td style={{ ...tdStyle, width: '60%' }}>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', inset: '-4px -6px', width: `${(r.n / max) * 100}%`, background: C.bg, borderRadius: '4px', opacity: 0.6 }} />
                <span style={{ position: 'relative' }}>{r.name}</span>
              </div>
            </td>
            <td style={{ ...tdStyle, textAlign: 'right', color: C.soft, whiteSpace: 'nowrap' }}>
              {r.n} {unit}{r.avg_seconds !== undefined ? ` · ${formatDuration(r.avg_seconds)} avg` : ''}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default async function VisitorsTab({ days }: { days: number }) {
  const admin = await getAdmin()
  if (!admin.ok) return null
  const range = [7, 30, 90, 365].includes(days) ? days : 30
  const { data, error } = await admin.supabase.rpc('admin_visitor_summary', { p_days: range })
  if (error || !data) {
    return <Section title="One more Supabase step"><p style={{ fontSize: '13px', color: C.text, margin: 0 }}>Visitor stats need the admin database update (migration 0008) to be run in Supabase first.</p></Section>
  }
  const s = data as Summary

  return (
    <>
      <div style={{ display: 'flex', gap: '6px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: C.soft, marginRight: '4px' }}>Show the last</span>
        {[7, 30, 90, 365].map((d) => (
          <Link key={d} href={`/admin?tab=visitors&days=${d}`} style={{ fontSize: '12px', padding: '5px 12px', borderRadius: '20px', textDecoration: 'none', background: range === d ? C.head : C.card, color: range === d ? C.bg : C.text }}>
            {d === 365 ? 'year' : `${d} days`}
          </Link>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <Stat label="Visitors" value={s.visitors} sub="different people (by browser)" />
        <Stat label="Visits" value={s.visits} sub={`${s.views} pages viewed`} />
        <Stat label="Time on site" value={formatDuration(s.avg_seconds)} sub="average per visit" />
        <Stat label="Pages per visit" value={s.pages_per_visit} />
        <Stat label="Members' views" value={s.views ? `${Math.round((s.member_views / s.views) * 100)}%` : '—'} sub="of page views were signed in" />
      </div>

      <Section title="Visitors per day">
        {s.views === 0
          ? <Empty>No visits recorded yet. Counting starts once visit tracking is live.</Empty>
          : <Bars data={s.daily.map((d) => ({ day: d.day.slice(5), value: d.visitors }))} color="#9AD0F5" />}
      </Section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '0 20px' }}>
        <Section title="Countries" flush><List rows={s.top_countries} /></Section>
        <Section title="Regions" flush><List rows={s.top_regions} /></Section>
        <Section title="Cities" flush><List rows={s.top_cities} /></Section>
        <Section title="Where visitors came from" flush><List rows={s.referrers} unit="visits" /></Section>
        <Section title="Devices" flush><List rows={s.devices} /></Section>
      </div>

      <Section title="Most-viewed pages" flush>
        {s.top_pages?.length ? (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ background: C.bg }}><th style={thStyle}>Page</th><th style={thStyle}>Views</th><th style={thStyle}>Avg time</th></tr></thead>
            <tbody>
              {s.top_pages.map((p) => (
                <tr key={p.name}>
                  <td style={tdStyle}><Link href={p.name} style={{ color: C.text }}>{p.name}</Link></td>
                  <td style={tdStyle}>{p.n}</td>
                  <td style={{ ...tdStyle, color: C.soft }}>{formatDuration(p.avg_seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No page views yet.</Empty>}
      </Section>
      <p style={{ fontSize: '11px', color: C.soft }}>Anonymous: no names, emails or IP addresses are stored. Location is approximate. Visitors with &ldquo;Do Not Track&rdquo; turned on, admin pages and search-engine bots aren&rsquo;t counted.</p>
    </>
  )
}
