// components/Pagination.tsx — "← Prev 1 2 3 … 40 Next →" links.
// hrefFor(n) builds the address for page n, so each page has its own link.
import Link from 'next/link'

/** Page numbers to show: first, last, and two either side of the current one. */
function pageList(current: number, last: number): (number | '…')[] {
  const out: (number | '…')[] = []
  for (let n = 1; n <= last; n++) {
    if (n === 1 || n === last || Math.abs(n - current) <= 2) out.push(n)
    else if (out[out.length - 1] !== '…') out.push('…')
  }
  return out
}

export default function Pagination({ page, lastPage, hrefFor, label = 'Pages' }: {
  page: number
  lastPage: number
  hrefFor: (n: number) => string
  label?: string
}) {
  if (lastPage <= 1) return null
  return (
    <nav aria-label={label} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginTop: '32px' }}>
      <PageLink href={hrefFor(page - 1)} disabled={page <= 1} label="Previous page">← Prev</PageLink>
      {pageList(page, lastPage).map((n, i) =>
        n === '…'
          ? <span key={`gap-${i}`} style={{ color: '#9A9488', fontSize: '13px', padding: '0 4px' }}>…</span>
          : <PageLink key={n} href={hrefFor(n)} current={n === page} label={`Page ${n}`}>{n}</PageLink>
      )}
      <PageLink href={hrefFor(page + 1)} disabled={page >= lastPage} label="Next page">Next →</PageLink>
    </nav>
  )
}

function PageLink({ href, children, current, disabled, label }: {
  href: string
  children: React.ReactNode
  current?: boolean
  disabled?: boolean
  label: string
}) {
  const style: React.CSSProperties = {
    minWidth: '38px', height: '38px', padding: '0 12px', boxSizing: 'border-box',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: '8px', fontSize: '13px', fontWeight: 500, textDecoration: 'none',
    border: `0.5px solid ${current ? '#5C6B47' : '#C9C4B8'}`,
    background: current ? '#5C6B47' : 'white',
    color: current ? '#F3EDE4' : '#5C6B47',
    opacity: disabled ? 0.4 : 1,
  }
  if (disabled) return <span aria-disabled="true" style={style}>{children}</span>
  if (current) return <span aria-current="page" aria-label={label} style={style}>{children}</span>
  return <Link href={href} aria-label={label} style={style}>{children}</Link>
}
