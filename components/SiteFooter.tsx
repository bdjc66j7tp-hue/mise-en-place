'use client'
// The footer on every page (help, FAQ, contact, privacy, terms), whether or
// not you're signed in. Admin pages have their own layout, so it's hidden there.
import { usePathname } from 'next/navigation'
import Footer from '@/components/Footer'

export default function SiteFooter() {
  const pathname = usePathname()
  if (pathname?.startsWith('/admin')) return null
  return <Footer />
}
