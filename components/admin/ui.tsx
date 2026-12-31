// components/admin/ui.tsx — shared look for the admin pages (dark green theme).
import Link from 'next/link'

export const C = {
  bg: '#27500A',
  card: '#3B6D11',
  line: '#639922',
  soft: '#97C459',
  text: '#EAF3DE',
  head: '#C0DD97',
  warn: '#F4C76B',
}

export const cardStyle: React.CSSProperties = { background: C.card, borderRadius: '12px', padding: '20px', border: `0.5px solid ${C.line}` }
export const thStyle: React.CSSProperties = { padding: '10px 14px', textAlign: 'left', fontSize: '10px', color: C.soft, textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500, whiteSpace: 'nowrap' }
export const tdStyle: React.CSSProperties = { padding: '10px 14px', fontSize: '13px', color: C.text, borderTop: `0.5px solid ${C.bg}`, verticalAlign: 'top' }
export const buttonStyle: React.CSSProperties = { display: 'inline-block', background: C.head, color: C.bg, border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', textDecoration: 'none', fontFamily: 'inherit' }
export const inputStyle: React.CSSProperties = { background: C.bg, border: `0.5px solid ${C.line}`, borderRadius: '8px', padding: '9px 12px', fontSize: '13px', color: C.text, fontFamily: 'inherit', outline: 'none' }

export function Shell({ email, children, active }: { email: string; children: React.ReactNode; active: string }) {
  const tabs = [
    { key: 'overview', label: 'Overview', href: '/admin' },
    { key: 'members', label: 'Members', href: '/admin?tab=members' },
    { key: 'signups', label: 'Email sign-ups', href: '/admin?tab=signups' },
    { key: 'recipes', label: 'Recipes', href: '/admin?tab=recipes' },
    { key: 'visitors', label: 'Visitors', href: '/admin?tab=visitors' },
    { key: 'log', label: 'Admin log', href: '/admin?tab=log' },
    { key: 'tools', label: 'Tools', href: '/admin?tab=tools' },
  ]
  return (
    <div style={{ minHeight: '100vh', background: C.bg, padding: '32px 20px 60px' }}>
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontFamily: 'Georgia, serif', fontSize: '22px', fontStyle: 'italic', color: C.head }}>Mise en Place admin</div>
            <div style={{ fontSize: '11px', color: C.line }}>Signed in as {email} · times in Vancouver time</div>
          </div>
          <Link href="/" style={{ fontSize: '12px', color: C.head }}>← Back to the site</Link>
        </div>
        <nav aria-label="Admin sections" style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '24px', background: C.card, padding: '4px', borderRadius: '10px', width: 'fit-content', maxWidth: '100%' }}>
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={active === t.key ? 'page' : undefined}
              style={{
                padding: '8px 14px', borderRadius: '8px', fontSize: '13px', textDecoration: 'none',
                background: active === t.key ? C.head : 'transparent',
                color: active === t.key ? C.bg : C.text,
                fontWeight: active === t.key ? 600 : 400,
              }}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div style={cardStyle}>
      <div style={{ fontSize: '11px', color: C.soft, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontFamily: 'Georgia, serif', fontSize: '32px', color: C.text, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: '12px', color: C.soft, marginTop: '8px' }}>{sub}</div>}
    </div>
  )
}

export function Section({ title, right, children, flush }: { title: string; right?: React.ReactNode; children: React.ReactNode; flush?: boolean }) {
  return (
    <div style={{ ...cardStyle, padding: 0, overflow: 'hidden', marginBottom: '20px' }}>
      <div style={{ padding: '14px 20px', borderBottom: `0.5px solid ${C.bg}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: '16px', fontStyle: 'italic', color: C.head }}>{title}</div>
        {right}
      </div>
      <div style={flush ? undefined : { padding: '16px 20px' }}>{children}</div>
    </div>
  )
}

/** A simple bar chart for 30 days of counts. */
export function Bars({ data, color = C.head, height = 90 }: { data: { day: string; value: number }[]; color?: string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const total = data.reduce((a, d) => a + d.value, 0)
  const w = 100 / Math.max(1, data.length)
  return (
    <div>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ width: '100%', height: `${height}px`, display: 'block' }} role="img" aria-label={`${total} in the last ${data.length} days`}>
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 4)
          return (
            <rect key={d.day} x={i * w + w * 0.15} y={height - h} width={w * 0.7} height={Math.max(h, d.value > 0 ? 1.5 : 0.4)} fill={d.value > 0 ? color : C.line} opacity={d.value > 0 ? 1 : 0.4}>
              <title>{`${d.day}: ${d.value}`}</title>
            </rect>
          )
        })}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: C.soft, marginTop: '4px' }}>
        <span>{data[0]?.day}</span>
        <span>{total} in {data.length} days · busiest day {max === 1 && total === 0 ? 0 : max}</span>
        <span>{data[data.length - 1]?.day}</span>
      </div>
    </div>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: '28px', textAlign: 'center', color: C.soft, fontStyle: 'italic', fontSize: '13px' }}>{children}</div>
}

export function NotAdmin() {
  return (
    <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ ...cardStyle, width: '340px', textAlign: 'center' }}>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: '22px', fontStyle: 'italic', color: C.head, marginBottom: '8px' }}>Mise en Place</div>
        <div style={{ fontSize: '13px', color: C.text, marginBottom: '20px' }}>This page is for site admins only.</div>
        <Link href="/recipes" style={{ fontSize: '13px', color: C.head }}>Back to recipes</Link>
      </div>
    </div>
  )
}
