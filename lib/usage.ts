// lib/usage.ts
// Per-member daily limits for the features that cost money to run
// (recipe import uses Firecrawl + Claude; the meal planner uses Claude).
//
// Each use is logged as a row in public.usage_events (see migration 0004).
// Admins are never limited. If the table hasn't been created yet, limits are
// skipped (fail open) so the site keeps working until the migration is run.
import type { SupabaseClient } from '@supabase/supabase-js'

export type UsageKind = 'import' | 'meal_planner'

// Daily caps. Override in Vercel with USAGE_LIMIT_IMPORT / USAGE_LIMIT_MEAL_PLANNER.
const DEFAULT_LIMITS: Record<UsageKind, number> = {
  import: 5,        // free beta: 5 recipe imports a day per member
  meal_planner: 20,
}

function limitFor(kind: UsageKind): number {
  const env = process.env[`USAGE_LIMIT_${kind.toUpperCase()}`]
  const n = env ? Number(env) : NaN
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_LIMITS[kind]
}

export type UsageCheck =
  | { allowed: true }
  | { allowed: false; limit: number; message: string }

// Accounts excused from the daily limits besides admins: the site's own
// curator account (Mise en Place Kitchen), used to seed recipes.
// More can be added in Vercel with USAGE_EXEMPT_USER_IDS (comma-separated ids).
const EXEMPT_USER_IDS = new Set([
  'eb4ad807-4a40-4b34-8deb-bfecf0301da2', // Mise en Place Kitchen
  ...(process.env.USAGE_EXEMPT_USER_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
])

/** Checks the member's use of `kind` over the last 24 hours. */
export async function checkUsage(
  supabase: SupabaseClient,
  userId: string,
  kind: UsageKind,
): Promise<UsageCheck> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', userId)
    .single()
  if (profile?.is_admin || EXEMPT_USER_IDS.has(userId)) return { allowed: true }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { count, error } = await supabase
    .from('usage_events')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('kind', kind)
    .gte('created_at', since)

  if (error) {
    // Most likely the usage_events table doesn't exist yet. Don't block members.
    console.warn('Usage check skipped:', error.message)
    return { allowed: true }
  }

  const limit = limitFor(kind)
  if ((count ?? 0) >= limit) {
    const what = kind === 'import' ? 'recipe imports' : 'meal plans'
    return {
      allowed: false,
      limit,
      message: `You've reached today's limit of ${limit} ${what}. It resets 24 hours after your first one today.`,
    }
  }
  return { allowed: true }
}

/** Records one use. Never throws. */
export async function recordUsage(
  supabase: SupabaseClient,
  userId: string,
  kind: UsageKind,
): Promise<void> {
  const { error } = await supabase.from('usage_events').insert([{ user_id: userId, kind }])
  if (error) console.warn('Usage record skipped:', error.message)
}
