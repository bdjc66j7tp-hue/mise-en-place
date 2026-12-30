// lib/level.ts — Mise en Place's four kitchen levels.
//
// Imported recipes describe difficulty in the creator's own words
// ("easy peasy", "not too tricky", "a challenge"...). Everything is sorted
// into four levels. Keep this list in step with public.recipe_level() in
// supabase/migrations/0006_kitchen_levels.sql, which the gallery filter uses.

export const KITCHEN_LEVELS = [
  { key: 'beginner',  label: 'Beginner',  hint: 'Anyone can make this' },
  { key: 'novice',    label: 'Novice',    hint: 'A little kitchen experience helps' },
  { key: 'line-cook', label: 'Line Cook', hint: 'Confident technique and timing' },
  { key: 'chef',      label: 'Chef',      hint: 'Advanced, project-level cooking' },
] as const

export type KitchenLevelKey = (typeof KITCHEN_LEVELS)[number]['key']

const WORDS: Record<KitchenLevelKey, string[]> = {
  beginner: ['beginner', 'very easy', 'super easy', 'easy peasy', 'easy', 'simple', 'quick and easy', 'quick & easy', 'effortless', 'basic'],
  novice: ['novice', 'medium', 'moderate', 'intermediate', 'not too tricky', 'easy-medium', 'easy to medium', 'average', 'some skill'],
  'line-cook': ['line cook', 'hard', 'difficult', 'challenging', 'a challenge', 'more effort', 'showing off', 'medium-hard', 'tricky'],
  chef: ['chef', 'advanced', 'expert', 'very hard', 'very difficult', 'professional', 'master'],
}

/** Sort any difficulty wording into one of the four levels (null if unknown or blank). */
export function kitchenLevel(raw: string | null | undefined): KitchenLevelKey | null {
  const s = (raw ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!s) return null
  // Exact matches first, then "contains" — checking the hardest levels first so
  // "very hard" isn't read as "hard", and "medium-hard" isn't read as "medium".
  for (const key of ['chef', 'line-cook', 'novice', 'beginner'] as KitchenLevelKey[]) {
    if (WORDS[key].includes(s)) return key
  }
  for (const key of ['chef', 'line-cook', 'novice', 'beginner'] as KitchenLevelKey[]) {
    if (WORDS[key].some((w) => s.includes(w))) return key
  }
  return null
}

export function levelLabel(key: string | null | undefined): string | null {
  return KITCHEN_LEVELS.find((l) => l.key === key)?.label ?? null
}

/** What to show on a recipe: our level if we can sort it, otherwise the creator's wording. */
export function displayLevel(raw: string | null | undefined): string | null {
  return levelLabel(kitchenLevel(raw)) ?? ((raw ?? '').trim() || null)
}
