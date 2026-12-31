// app/api/track/route.ts — records anonymous page views for the admin Visitors tab.
//
// No names, emails or IP addresses are stored. Location is the rough country,
// region and city that the host (Vercel) works out from the connection.
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora|pinterest|vkshare|whatsapp|telegram|discord|headless|lighthouse/i
const OWN_HOSTS = ['miseenplacerecipes.com', 'www.miseenplacerecipes.com']

function decode(v: string | null): string {
  if (!v) return ''
  try { return decodeURIComponent(v) } catch { return v }
}

function device(ua: string): string {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return 'tablet'
  if (/mobi|iphone|android/i.test(ua)) return 'phone'
  return 'computer'
}

const COUNTRY = typeof Intl !== 'undefined' && 'DisplayNames' in Intl
  ? new Intl.DisplayNames(['en'], { type: 'region' })
  : null

export async function POST(request: NextRequest) {
  const ua = request.headers.get('user-agent') ?? ''
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 })

  let body: Record<string, unknown>
  try { body = JSON.parse(await request.text()) } catch { return new NextResponse(null, { status: 400 }) }

  const visitor = typeof body.visitor === 'string' ? body.visitor : ''
  if (!/^[a-z0-9-]{8,64}$/i.test(visitor)) return new NextResponse(null, { status: 400 })

  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll() { return cookieStore.getAll() }, setAll() {} } }
  )

  // Time on page: update the view we recorded earlier.
  if (body.type === 'time') {
    const id = Number(body.id)
    const seconds = Math.round(Number(body.seconds))
    if (Number.isFinite(id) && Number.isFinite(seconds) && seconds > 0) {
      await supabase.rpc('track_time', { p_id: id, p_visitor: visitor, p_seconds: seconds })
    }
    return new NextResponse(null, { status: 204 })
  }

  // A new page view.
  const path = typeof body.path === 'string' ? body.path.split('?')[0].slice(0, 300) : ''
  const session = typeof body.session === 'string' ? body.session : ''
  if (!path.startsWith('/') || path.startsWith('/admin') || !/^[a-z0-9-]{8,64}$/i.test(session)) {
    return new NextResponse(null, { status: 204 })
  }

  let referrer = ''
  if (typeof body.referrer === 'string' && body.referrer) {
    try {
      const host = new URL(body.referrer).hostname.replace(/^www\./, '').replace(/^l\.|^lm\.|^m\./, '')
      if (!OWN_HOSTS.includes(host) && !OWN_HOSTS.includes(`www.${host}`) && !host.endsWith('.vercel.app')) referrer = host
    } catch { /* ignore */ }
  }

  const countryCode = request.headers.get('x-vercel-ip-country') ?? ''
  let country = countryCode
  try { country = (countryCode && COUNTRY?.of(countryCode)) || countryCode } catch { /* keep the code */ }

  const { data: { user } } = await supabase.auth.getUser()

  const { data: id } = await supabase.rpc('track_view', {
    p_visitor: visitor,
    p_session: session,
    p_path: path,
    p_referrer: referrer,
    p_country: country,
    p_region: decode(request.headers.get('x-vercel-ip-country-region')),
    p_city: decode(request.headers.get('x-vercel-ip-city')),
    p_device: device(ua),
    p_member: !!user,
  })
  return NextResponse.json({ id: id ?? null })
}
