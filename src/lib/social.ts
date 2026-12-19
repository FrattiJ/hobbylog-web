import type { Entry } from '@/types/database'

// How two libraries line up. Titles match on their catalog id when both have
// one, otherwise on hobby and title.

const norm = (t: string) => t.toLowerCase().replace(/[™®©]/g, '').trim()

export function titleKey(e: Pick<Entry, 'external_source' | 'external_id' | 'hobby_category' | 'title'>): string {
  return e.external_source && e.external_id ? `id:${e.external_source}:${e.external_id}` : `t:${e.hobby_category}:${norm(e.title)}`
}

/** Fewer shared ratings than this and a percentage would be noise. */
export const MIN_SHARED_RATINGS = 3

export interface TasteMatch {
  /** 100 when every shared rating is identical, falling 10 points per point of average difference. */
  pct: number | null
  /** Titles both of you rated. */
  shared: number
  /** Titles both of you have, rated or not. */
  inCommon: number
}

export function tasteMatch(mine: Entry[], theirs: Entry[]): TasteMatch {
  const byKey = new Map(mine.map((e) => [titleKey(e), e]))
  let inCommon = 0
  const gaps: number[] = []
  for (const t of theirs) {
    const m = byKey.get(titleKey(t))
    if (!m) continue
    inCommon++
    if (m.rating != null && t.rating != null) gaps.push(Math.abs(m.rating - t.rating))
  }
  const pct = gaps.length >= MIN_SHARED_RATINGS
    ? Math.max(0, Math.min(100, Math.round(100 - (gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10)))
    : null
  return { pct, shared: gaps.length, inCommon }
}
