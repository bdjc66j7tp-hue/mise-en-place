// lib/time.ts
// Recipe times are stored as free text from the AI importer ("15 minutes",
// "1 hr 20 mins", "PT45M", "30-40 min"...). parseMinutes turns those into a
// number of minutes so the gallery can filter by total time. Returns null
// when nothing sensible can be read, so unknown times never pass a time filter
// by accident.

export function parseMinutes(value: string | null | undefined): number | null {
  if (!value) return null
  const s = String(value).toLowerCase().trim()
  if (!s) return null

  // ISO-8601 durations, e.g. PT1H20M
  const iso = s.match(/^p(?:t)?(?:(\d+)h)?(?:(\d+)m)?/i)
  if (iso && (iso[1] || iso[2])) {
    return (parseInt(iso[1] || '0', 10) * 60) + parseInt(iso[2] || '0', 10)
  }

  let total = 0
  let found = false

  // Ranges like "30-40 min" — use the upper bound so the filter stays honest
  const normalised = s.replace(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/g, '$2')

  const hours = normalised.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/)
  if (hours) { total += parseFloat(hours[1]) * 60; found = true }

  const mins = normalised.match(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\b/)
  if (mins) { total += parseFloat(mins[1]); found = true }

  // A bare number ("20") — assume minutes
  if (!found) {
    const bare = normalised.match(/^(\d+(?:\.\d+)?)$/)
    if (bare) { total = parseFloat(bare[1]); found = true }
  }

  return found ? Math.round(total) : null
}

// Total of prep + cook. If only one is known, that one is used; if neither is
// known, returns null.
export function totalMinutes(prep: string | null | undefined, cook: string | null | undefined): number | null {
  const p = parseMinutes(prep)
  const c = parseMinutes(cook)
  if (p === null && c === null) return null
  return (p ?? 0) + (c ?? 0)
}
