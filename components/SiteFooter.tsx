'use client'
// The footer on every page except the home page (which shows the full footer)
// and admin pages. It starts as one slim line of links (Help & FAQ, Contact,
// Privacy, Terms) and "More" opens the full footer.
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Footer from '@/components/Footer'

const linkStyle: React.CSSProperties = { color: '#7A7468', textDecoration: 'none', fontSize: '12px', whiteSpace: 'nowrap' }

export default function SiteFooter() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  if (!pathname || pathname === '/' || pathname.startsWith('/admin')) return null
  if (open) return <Footer />

  return (
    <footer className="no-print" style={{ marginTop: 'auto', borderTop: '0.5px solid #E4DACB', background: '#F3EDE4', padding: '14px clamp(16px, 5vw, 40px)', fontFamily: 'var(--font-montserrat), Arial, sans-serif' }}>
      <nav aria-label="Footer" style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: '18px', rowGap: '6px' }}>
        <span style={{ ...linkStyle, fontFamily: 'var(--font-playfair), Georgia, serif', color: '#5C6B47', fontSize: '13px' }}>Mise en Place</span>
        <Link href="/faq" style={linkStyle}>Help &amp; FAQ</Link>
        <a href="mailto:miseenplacerecipessupport@gmail.com" style={linkStyle}>Contact</a>
        <Link href="/privacy" style={linkStyle}>Privacy</Link>
        <Link href="/terms" style={linkStyle}>Terms</Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          style={{ ...linkStyle, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: '#5C6B47', fontWeight: 600 }}
        >
          More ▾
        </button>
      </nav>
    </footer>
  )
}
