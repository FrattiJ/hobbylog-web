import type { Entry } from '@/types/database'

// How two libraries line up. Titles match on their catalog id when both have
// one, otherwise on hobby and title.

const norm = (t: string) => t.toLowerCase().replace(/[™®©]/g, '').trim()

export function titleKey(e: Pick<Entry, 'external_source' | 'external_id' | 'hobby_category' | 'title'>): string {
  return e.external_source && e.external_id ? `id:${e.external_source}:${e.external_id}` : `t:${e.hobby_category}:${norm(e.title)}`
}

/** Fewer shared ratings than this and a percentage would be noise. */
export const MIN_SHARED_RATINGS = 3

/** How many of a friend's favourites the match is measured on. */
export const TOP_N = 10

export interface SharedFavourite { theirs: Entry; mine: Entry }

export interface TasteMatch {
  /** 100 when you rate their favourites exactly as they do, falling 10 points per point of average difference. */
  pct: number | null
  /** Their highest-rated titles that you have rated too, best first, at most TOP_N. */
  favourites: SharedFavourite[]
  /** Titles both of you have, rated or not. */
  inCommon: number
}

// Measured on their favourites: the ten titles they rated highest that you have
// rated as well. Whether you agree about what they love says more than an
// average over everything you both happen to own.
export function tasteMatch(mine: Entry[], theirs: Entry[]): TasteMatch {
  const byKey = new Map(mine.map((e) => [titleKey(e), e]))
  let inCommon = 0
  const both: SharedFavourite[] = []
  for (const t of theirs) {
    const m = byKey.get(titleKey(t))
    if (!m) continue
    inCommon++
    if (m.rating != null && t.rating != null) both.push({ theirs: t, mine: m })
  }
  // Ties on their rating break by title, never by yours: picking the ones you
  // agree with would flatter the match.
  const favourites = both.sort((a, b) => (b.theirs.rating! - a.theirs.rating!) || a.theirs.title.localeCompare(b.theirs.title)).slice(0, TOP_N)
  const gaps = favourites.map((f) => Math.abs(f.theirs.rating! - f.mine.rating!))
  const pct = gaps.length >= MIN_SHARED_RATINGS
    ? Math.max(0, Math.min(100, Math.round(100 - (gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10)))
    : null
  return { pct, favourites, inCommon }
}
