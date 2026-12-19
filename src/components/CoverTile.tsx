'use client'

import Link from 'next/link'
import { Star, Check } from 'lucide-react'
import { accentVar } from './ui/accent'
import type { Entry } from '@/types/database'
import { HOBBY_MAP, BOOK_SUBTYPE_MAP, STATUS_COLORS, statusLabelFor } from '@/lib/hobbies'
import { readRecipe, formatCookTime } from '@/lib/recipe'
import { formatDayShort, formatDay } from '@/lib/format'
import { ordinal, type Finish } from '@/lib/finishes'

// What sits under the title. One line, chosen by what is most useful to know
// about an entry in that state.
function metaLine(entry: Entry, context: 'library' | 'shelf', showStatus: boolean, finish?: Finish): string {
  const hobby = HOBBY_MAP[entry.hobby_category]
  if (context === 'shelf') {
    // On the shelf a tile is one finish. When there has been more than one,
    // say which this is, so the same cover in two years is not a mystery.
    const date = formatDayShort(finish ? finish.date : entry.date_completed)
    return finish && finish.of > 1 ? [date, `${ordinal(finish.nth)} time`].filter(Boolean).join(', ') : date
  }
  if (hobby?.recipe) {
    const r = readRecipe(entry.metadata)
    const parts = [formatCookTime(r.cook_minutes), entry.progress_current > 0 ? `Made ${entry.progress_current}x` : null].filter(Boolean)
    return parts.join(', ')
  }
  // Beside a "Completed" label the date is one fact too many for a tile; it
  // shows once the tab has already said these are all finished.
  if (entry.status === 'completed') return !showStatus && entry.date_completed ? `Finished ${formatDay(entry.date_completed)}` : ''
  if (entry.status === 'in_progress') {
    const unit = entry.hobby_category === 'books' && entry.book_subtype
      ? BOOK_SUBTYPE_MAP[entry.book_subtype]?.progressUnit ?? hobby?.progressUnit
      : hobby?.progressUnit
    const total = entry.progress_total
      || (entry.hobby_category === 'games' && entry.metadata?.time_to_beat ? Number(entry.metadata.time_to_beat) : null)
    if (hobby?.percentBased) return `${entry.progress_current}%`
    return total ? `${entry.progress_current} of ${total} ${unit}` : `${entry.progress_current} ${unit}`
  }
  return ''
}

// One entry as a poster: the cover does the talking, with the few facts worth
// seeing at a glance laid over or under it. Used by the library grid and the
// shelf. In select mode it is a toggle; otherwise it is a real link, so it can
// be opened in a new tab like any other.
export default function CoverTile({ entry, context = 'library', showStatus = true, showHobby = false, selectable = false, selected = false, onToggleSelect, finish, note, action }: {
  entry: Entry
  context?: 'library' | 'shelf'
  /** Which finish this tile stands for, on the shelf. Defaults to the entry's latest. */
  finish?: Finish
  /** A line of the reader's own words to show under the tile, with its date. */
  note?: { text: string; date: string } | null
  showStatus?: boolean
  showHobby?: boolean
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: (id: string) => void
  /** A button under the tile, outside its link (Home's Log). */
  action?: React.ReactNode
}) {
  const hobby = HOBBY_MAP[entry.hobby_category]
  const accent = hobby?.accent ?? '#a577f2'
  const total = entry.progress_total
    || (entry.hobby_category === 'games' && entry.metadata?.time_to_beat ? Number(entry.metadata.time_to_beat) : null)
  const pct = total && !hobby?.recipe ? Math.min(100, Math.round((entry.progress_current / total) * 100)) : null
  const meta = metaLine(entry, context, showStatus, finish)
  const statusColor = STATUS_COLORS[entry.status]

  const body = (
    <>
      <div className={`tile-frame chamfer${selected ? ' selected' : ''}`}>
        {entry.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.cover_url} alt="" loading="lazy" decoding="async" width={300} height={450} />
        ) : (
          // No artwork: say so with the title itself rather than a fake cover.
          <div className="tile-fallback"><span className="ink">{entry.title}</span></div>
        )}

        {entry.status === 'backlog' && entry.priority != null && context === 'library' && (
          <span className="cover-badge" style={{ left: 12 }}>
            <span className="sr-only">Rank </span>#{entry.priority}
          </span>
        )}
        {entry.rating != null && (
          <span className="cover-badge" style={{ right: 8 }}>
            <Star size={11} aria-hidden="true" style={{ fill: '#fbbf24' }} />
            <span><span className="sr-only">Rated </span>{entry.rating}</span>
          </span>
        )}
        {selectable && <span className="tile-check" aria-hidden="true">{selected && <Check size={15} />}</span>}
        {pct !== null && entry.status === 'in_progress' && (
          <div className="cover-progress" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
        )}
      </div>

      <p className="tile-title">{entry.title}</p>
      <p className="tile-meta">
        {showHobby && <span className="ink">{hobby?.label}</span>}
        {showStatus && <span className="status" style={accentVar(statusColor)}>{statusLabelFor(hobby, entry.status)}</span>}
        {meta && <span>{meta}</span>}
      </p>
      {note && (
        <p className="tile-note">
          <span className="sr-only">Last note, {formatDay(note.date)}: </span>
          &ldquo;{note.text}&rdquo;
        </p>
      )}
    </>
  )

  if (selectable) {
    return (
      <button type="button" className="tile" aria-pressed={selected} onClick={() => onToggleSelect?.(entry.id)}
        style={{ display: 'block', width: '100%', padding: 0, background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit', ...accentVar(accent) }}>
        {body}
      </button>
    )
  }
  const link = (
    <Link href={`/entry?id=${entry.id}`} className="tile" style={{ display: 'block', textDecoration: 'none', color: 'inherit', ...accentVar(accent) }}>
      {body}
    </Link>
  )
  if (!action) return link
  return (
    <div className="tile-wrap" style={accentVar(accent)}>
      {link}
      <div className="tile-action">{action}</div>
    </div>
  )
}
