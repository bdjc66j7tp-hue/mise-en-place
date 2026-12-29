// components/LegalPage.tsx — shared layout for /privacy and /terms.
import Link from 'next/link'

export type LegalSection = { heading: string; body: React.ReactNode }

export const SUPPORT_EMAIL = 'miseenplacerecipessupport@gmail.com'

export const linkStyle = { color: '#5C6B47', fontWeight: 500 } as const

export default function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string
  title: string
  updated: string
  intro: React.ReactNode
  sections: LegalSection[]
}) {
  return (
    <main>
      <section style={{ background: '#5C6B47', padding: '64px 24px 56px' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto', textAlign: 'center' }}>
          <Link href="/" style={{ fontSize: '12px', color: '#DCE0D2', textDecoration: 'none' }}>
            &lsaquo; Mise en Place
          </Link>
          <p style={{ fontSize: '11px', color: '#DCE0D2', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 500, marginTop: '20px', marginBottom: '8px' }}>
            {eyebrow}
          </p>
          <h1 style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '34px', color: '#F3EDE4', fontWeight: 400, marginBottom: '14px' }}>
            {title}
          </h1>
          <p style={{ fontSize: '13px', color: '#DCE0D2', margin: 0 }}>Last updated {updated}</p>
        </div>
      </section>

      <section style={{ padding: '48px 24px 80px', background: '#F3EDE4' }}>
        <div style={{ maxWidth: '680px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ background: 'white', borderRadius: '14px', padding: '22px 24px', border: '0.5px solid #E4DACB', fontSize: '14px', color: '#5A564D', lineHeight: 1.7 }}>
            {intro}
          </div>
          {sections.map((s, i) => (
            <div key={i} style={{ background: 'white', borderRadius: '14px', padding: '22px 24px', border: '0.5px solid #E4DACB' }}>
              <h2 style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '17px', color: '#21201D', fontWeight: 400, marginBottom: '8px' }}>
                {i + 1}. {s.heading}
              </h2>
              <div style={{ fontSize: '14px', color: '#5A564D', lineHeight: 1.7 }}>{s.body}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
