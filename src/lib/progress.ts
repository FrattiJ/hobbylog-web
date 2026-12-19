import { HOBBY_MAP, BOOK_SUBTYPE_MAP } from './hobbies'
import { todayIso } from './format'
import type { BookSubtype, HobbyCategory } from '@/types/database'

// How far along an entry is, and what changing its status does to its dates
// and progress. The entry page, the Log dialog and the checklist all follow
// these rules, so a status means the same thing wherever it is set.

interface Measured {
  hobby_category: string
  progress_total: number | null
  metadata?: Record<string, unknown> | null
}

interface Dated {
  date_started: string | null
  date_completed: string | null
}

interface StatusPatch {
  status?: string
  progress_current?: number
  progress_total?: number
  date_started?: string | null
  date_completed?: string | null
}

/** An entry's full length: its own total, or for a game without one, its time to beat. */
export function totalOf(e: Measured): number | null {
  if (e.progress_total) return e.progress_total
  const timeToBeat = e.hobby_category === 'games' ? Number(e.metadata?.time_to_beat) : NaN
  return timeToBeat > 0 ? timeToBeat : null
}

/** What an entry's progress is counted in: pages, episodes, hours, minutes. */
export function unitOf(e: { hobby_category: string; book_subtype?: string | null }): string {
  const subtype = e.hobby_category === 'books' && e.book_subtype ? BOOK_SUBTYPE_MAP[e.book_subtype as BookSubtype] : undefined
  return subtype?.progressUnit ?? HOBBY_MAP[e.hobby_category as HobbyCategory]?.progressUnit ?? ''
}

/** A blank start or finish date fills in with today when the status implies it. */
export function datesFor(status: string, e: Dated): Pick<StatusPatch, 'date_started' | 'date_completed'> {
  if (status === 'in_progress' && !e.date_started) return { date_started: todayIso() }
  if (status === 'completed' && !e.date_completed) return { date_completed: todayIso() }
  return {}
}

/** Backlog ranks only need closing up when something joins or leaves the backlog. */
export function movesRanks(from: string, to: string): boolean {
  return from !== to && (from === 'backlog' || to === 'backlog')
}

/** Where a project's checklist puts it: its share done and the status that means. Null with no checklist. */
export function checklistStanding(items: { done: boolean }[]): { pct: number; status: string } | null {
  if (items.length === 0) return null
  const done = items.filter((i) => i.done).length
  return {
    pct: Math.round((done / items.length) * 100),
    status: done === items.length ? 'completed' : done > 0 ? 'in_progress' : 'backlog',
  }
}

/** What finishing filled in on the page, so stepping back off Completed can take it out again. */
export interface FinishFill {
  date: string | null
  from: number
  to: number
}

/**
 * What changing an entry's status writes. Finishing fills the bar (never for
 * games: their hours are what was played) and a blank finish date; stepping
 * straight back off Completed takes both out again, unless they were changed
 * in between.
 */
export function planStatus(e: Measured & Dated, now: { status: string; progress: number; checklist: { done: boolean }[] }, next: string, fill: FinishFill | null) {
  const hobby = HOBBY_MAP[e.hobby_category as HobbyCategory]
  const patch: StatusPatch = { status: next, ...datesFor(next, e) }
  let base = now.progress
  if (now.status === 'completed' && fill) {
    if (fill.date && (e.date_completed == null || e.date_completed === fill.date)) patch.date_completed = null
    if (fill.to === now.progress) base = fill.from
  }
  let progress = base
  if (hobby?.percentBased) {
    // The checklist sets the percentage when there is one; otherwise the status does.
    progress = checklistStanding(now.checklist)?.pct ?? (next === 'completed' ? 100 : next === 'backlog' ? 0 : base)
    patch.progress_total = 100
  } else if (next === 'completed' && e.hobby_category !== 'games' && e.progress_total != null && base < e.progress_total) {
    progress = e.progress_total
  }
  // A recipe marked Made has been made at least once, logged or not.
  if (hobby?.recipe && next === 'completed' && progress < 1) progress = 1
  if (progress !== now.progress) patch.progress_current = progress
  const filled: FinishFill | null = next === 'completed' ? { date: patch.date_completed ?? null, from: now.progress, to: progress } : null
  return { patch, progress, fill: filled }
}
