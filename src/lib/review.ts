// An entry carries two kinds of writing. Its notes are the owner's notepad,
// and the database lets no one else read them (migration 0017). Its review is
// written once it is finished, lives in metadata.review, and is what friends,
// exports and Personal OS read. Reviews written into notes before 0.13.0 were
// copied into reviews when notes closed (migration 0016).

/** The entry's review, or '' when none has been written. */
export function reviewOf(e: { metadata: Record<string, unknown> | null }): string {
  const r = e.metadata?.review
  return typeof r === 'string' ? r.trim() : ''
}
