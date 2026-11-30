// Books are logged by where you got to, not by how much you read. A page
// number is what you can see in the book; the count of pages read is a sum
// you would otherwise do by hand. The session still stores the count
// (progress_logged), so stats, pace and the timeline are unchanged.
//
// "From" defaults to the entry's current position, and can be edited. That is
// how a book picked up mid-way gets the right credit: the first log says
// "from 180 to 212", and only the 32 pages read since logging began count.
import { BOOK_SUBTYPE_MAP } from './hobbies'
import type { BookSubtype } from '@/types/database'

export function logsByPosition(e: { hobby_category: string; book_subtype?: string | null }): boolean {
  if (e.hobby_category !== 'books') return false
  // Audiobooks count minutes, and a sitting's length already is the progress.
  return (e.book_subtype ?? 'book') !== 'audiobook'
}

// The noun for a position: "Page", "Chapter", "Issue", "Episode".
export function positionLabel(e: { book_subtype?: string | null }): string {
  return BOOK_SUBTYPE_MAP[(e.book_subtype ?? 'book') as BookSubtype]?.progressLabel ?? 'Page'
}

export type PositionResult = { ok: true; read: number; reached: number } | { ok: false; error: string }

// The count read between two positions. Reaching past the total is allowed
// (editions differ) and lifts nothing: the caller clamps to the total.
export function readBetween(from: number, to: number): PositionResult {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to < 0) return { ok: false, error: 'Enter where you started and where you got to.' }
  if (to <= from) return { ok: false, error: `You ended at ${to}, which is not past where you started (${from}).` }
  return { ok: true, read: Math.round((to - from) * 10) / 10, reached: to }
}
