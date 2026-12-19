import { HOBBY_MAP } from './hobbies'
import { insertSession, updateEntry, normalizeBacklogPriorities } from './db'
import { logsByPosition, readBetween } from './position'
import { totalOf, datesFor, movesRanks } from './progress'
import { todayIso } from './format'
import type { Entry, EntryStatus, Session } from '@/types/database'

// Logging a sitting, the same way from Home, the sidebar, the phone's Log
// button and an entry's own page.

/**
 * How a sitting counts toward an entry.
 * cook: every log is one more time a recipe was made.
 * checklist: a project moves by its checklist, so a log keeps the time only.
 * hours: a game's time played is its progress.
 * minutes: a film's or audiobook's length is its progress, unless given.
 * position: a book logs the page or chapter it got to.
 * amount: everything else adds how much got done.
 */
export type LogKind = 'cook' | 'checklist' | 'hours' | 'minutes' | 'position' | 'amount'

export function logKindOf(e: Pick<Entry, 'hobby_category' | 'book_subtype'>): LogKind {
  const hobby = HOBBY_MAP[e.hobby_category]
  if (hobby?.recipe) return 'cook'
  if (hobby?.percentBased) return 'checklist'
  if (e.hobby_category === 'games') return 'hours'
  if (e.hobby_category === 'movies' || (e.hobby_category === 'books' && e.book_subtype === 'audiobook')) return 'minutes'
  return logsByPosition(e) ? 'position' : 'amount'
}

/** The Log form's fields, as typed. */
export interface LogForm {
  hours: string
  minutes: string
  amount: string
  from: string
  notes: string
}

export const EMPTY_LOG: LogForm = { hours: '', minutes: '', amount: '', from: '', notes: '' }

export interface LogPlan {
  session: Omit<Session, 'id' | 'created_at' | 'entry_id'>
  update: Partial<Entry>
  ranksMove: boolean
}

const round1 = (n: number) => Math.round(n * 10) / 10
const numberIn = (s: string): number | null => {
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : null
}

/** What logging this sitting writes, or why it cannot be logged as typed. */
export function planLog(e: Entry, form: LogForm): LogPlan | { error: string } {
  const kind = logKindOf(e)
  const minutes = (parseInt(form.hours) || 0) * 60 + (parseInt(form.minutes) || 0)
  const typed = numberIn(form.amount)
  let amount: number | null = null
  let reached: number | null = null
  if (kind === 'cook') amount = 1
  else if (kind === 'hours') amount = minutes ? round1(minutes / 60) : null
  else if (kind === 'minutes') amount = typed ?? (minutes || null)
  else if (kind === 'amount') amount = typed
  else if (kind === 'position' && typed != null) {
    const r = readBetween(numberIn(form.from) ?? e.progress_current ?? 0, typed)
    if (!r.ok) return { error: r.error }
    amount = r.read
    reached = r.reached
  }
  const notes = form.notes.trim()
  if (!minutes && amount == null && !notes) return { error: 'Add the time, how far you got, or a note.' }

  // A first cook makes a recipe Made; a session on something waiting starts it.
  const status: EntryStatus = kind === 'cook' ? 'completed' : e.status === 'backlog' || e.status === 'wishlist' ? 'in_progress' : e.status
  const update: Partial<Entry> = status !== e.status ? { status, ...datesFor(status, e) } : {}
  if (amount != null && amount > 0) {
    // Hours played keep adding up past a game's time to beat; nothing else runs past its total.
    const cap = kind === 'hours' ? Infinity : totalOf(e) ?? Infinity
    update.progress_current = reached != null ? Math.min(reached, cap) : round1(Math.min((e.progress_current ?? 0) + amount, cap))
  }
  return {
    session: { date: todayIso(), duration_minutes: minutes || null, progress_logged: amount, notes: notes || null },
    update,
    ranksMove: movesRanks(e.status, status),
  }
}

export async function saveLog(e: Entry, plan: LogPlan): Promise<void> {
  await insertSession({ entry_id: e.id, ...plan.session })
  if (Object.keys(plan.update).length) await updateEntry(e.id, plan.update)
  if (plan.ranksMove) await normalizeBacklogPriorities(e.hobby_category)
}
