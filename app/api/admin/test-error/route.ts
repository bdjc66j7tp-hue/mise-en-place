// app/api/admin/test-error/route.ts — admins only: throws a harmless test error
// so you can check that error monitoring (Sentry) is receiving reports.
import { NextResponse } from 'next/server'
import { getAdmin } from '@/lib/admin'

export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = await getAdmin()
  if (!admin.ok) return new NextResponse('Admins only', { status: 403 })
  throw new Error(`Test error from the Mise en Place admin page (${new Date().toISOString()})`)
}
