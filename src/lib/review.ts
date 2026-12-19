import { HOBBY_MAP } from './hobbies'
import type { HobbyCategory } from '@/types/database'

// An entry carries two kinds of writing. Its notes are a running notepad for
// the owner. Its review is written once it is finished, lives in
// metadata.review, and is what friends, exports and the taste model read.
//
// Before 0.13.0 a review was written into the notes, so a finished entry with
// no review of its own still offers its notes as one. A recipe has no review:
// its notes are "notes for next time" and are shown as such.

interface Writing {
  status: string
  notes: string | null
  hobby_category: string
  metadata: Record<string, unknown> | null
}

/** The entry's own review, or '' when none has been written. */
export function reviewOf(e: Pick<Writing, 'metadata'>): string {
  const r = e.metadata?.review
  return typeof r === 'string' ? r : ''
}

/** What others read as this entry's review, or null when there is nothing to show. */
export function sharedReviewOf(e: Writing): string | null {
  const own = reviewOf(e).trim()
  if (own) return own
  if (e.status !== 'completed' || HOBBY_MAP[e.hobby_category as HobbyCategory]?.recipe) return null
  return e.notes?.trim() || null
}
