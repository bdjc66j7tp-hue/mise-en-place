// app/admin/export/[kind]/route.ts — spreadsheet (CSV) downloads for admins.
import { NextResponse } from 'next/server'
import { getAdmin, csvCell } from '@/lib/admin'

export const dynamic = 'force-dynamic'

function csv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')
}

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const admin = await getAdmin()
  if (!admin.ok) return new NextResponse('Admins only', { status: 403 })
  const { kind } = await params
  const stamp = new Date().toISOString().slice(0, 10)
  let body = ''

  if (kind === 'members') {
    const { data, error } = await admin.supabase.rpc('admin_members', { p_search: null, p_limit: 500, p_offset: 0 })
    if (error) return new NextResponse(error.message, { status: 500 })
    const all = [...(data ?? [])]
    const total = all[0]?.total_count ?? 0
    for (let offset = 500; offset < total; offset += 500) {
      const { data: more } = await admin.supabase.rpc('admin_members', { p_search: null, p_limit: 500, p_offset: offset })
      all.push(...(more ?? []))
    }
    body = csv(
      ['Name', 'Email', 'Joined', 'Last visit', 'Signs in with', 'Public profile', 'Recipes', 'Drafts', 'Saved', 'Comments'],
      all.map((m) => [m.display_name, m.email, m.joined, m.last_visit, m.sign_in_method, m.is_public ? 'yes' : 'no', m.recipes, m.drafts, m.saved, m.comments])
    )
  } else if (kind === 'signups') {
    const rows: { email: string; created_at: string }[] = []
    for (let from = 0; ; from += 1000) {
      const { data } = await admin.supabase.from('waitlist').select('email, created_at').order('created_at', { ascending: false }).range(from, from + 999)
      rows.push(...(data ?? []))
      if (!data || data.length < 1000) break
    }
    body = csv(['Email', 'Signed up'], rows.map((r) => [r.email, r.created_at]))
  } else if (kind === 'recipes') {
    const rows: Record<string, unknown>[] = []
    for (let from = 0; ; from += 1000) {
      const { data } = await admin.supabase.from('recipes')
        .select('id, title, visibility, created_at, user_id, source_name, source_url, difficulty, photo_url')
        .order('created_at', { ascending: false }).range(from, from + 999)
      rows.push(...(data ?? []))
      if (!data || data.length < 1000) break
    }
    body = csv(
      ['Title', 'Status', 'Added', 'Member id', 'Creator', 'Original link', 'Difficulty', 'Has photo', 'Page'],
      rows.map((r) => [r.title, r.visibility, r.created_at, r.user_id, r.source_name, r.source_url, r.difficulty, r.photo_url ? 'yes' : 'no', `https://www.miseenplacerecipes.com/recipes/${r.id}`])
    )
  } else {
    return new NextResponse('Not found', { status: 404 })
  }

  return new NextResponse('\uFEFF' + body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="mise-en-place-${kind}-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
