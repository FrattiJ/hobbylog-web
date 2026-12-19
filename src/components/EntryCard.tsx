'use client'

import Link from 'next/link'
import { Star, Check, Clock } from 'lucide-react'
import type { Entry } from '@/types/database'
import { HOBBY_MAP, BOOK_SUBTYPE_MAP, STATUS_COLORS, statusLabelFor } from '@/lib/hobbies'
import { readRecipe, formatCookTime, DIFFICULTIES, MEAL_TAG_LABEL } from '@/lib/recipe'
import { accentVar } from './ui/accent'

const RANK = '#d97706'

export default function EntryCard({ entry, showType = true, selectable = false, selected = false, onToggleSelect }: {
  entry: Entry
  /** Kept for callers that pass a list position; cards no longer stagger in. */
  index?: number
  // The hobby badge. Worth showing where hobbies are mixed (search); on a
  // hobby's own page it only repeats the heading.
  showType?: boolean
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: (id: string) => void
}) {
  const hobby = HOBBY_MAP[entry.hobby_category]
  const accent = hobby?.accent ?? '#a577f2'
  const subtype = entry.hobby_category === 'books' && entry.book_subtype ? BOOK_SUBTYPE_MAP[entry.book_subtype] : null
  const displayLabel = subtype?.label ?? hobby?.label
  const progressUnit = subtype?.progressUnit ?? hobby?.progressUnit

  const recipe = hobby?.recipe ? readRecipe(entry.metadata) : null
  const recipeDifficulty = recipe ? DIFFICULTIES.find((d) => d.id === recipe.difficulty) : undefined
  const recipeTime = recipe ? formatCookTime(recipe.cook_minutes) : null

  const total = entry.progress_total
    || (entry.hobby_category === 'games' && entry.metadata?.time_to_beat ? Number(entry.metadata.time_to_beat) : null)
  const progress = total ? Math.min(100, Math.round((entry.progress_current / total) * 100)) : null

  const body = (
    <div className={`entry-card${selected ? ' selected' : ''}`} style={accentVar(accent)}>
      <div className="entry-card-cover">
        {entry.cover_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={entry.cover_url} alt="" loading="lazy" decoding="async" width={56} height={84} />
          : <span className="ink" aria-hidden="true">{entry.title[0]}</span>}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="entry-card-title">{entry.title}</p>
        <div className="entry-card-tags">
          {entry.status === 'backlog' && entry.priority != null && <span className="tag" style={accentVar(RANK)}><span className="sr-only">Rank </span>#{entry.priority}</span>}
          <span className="tag" style={accentVar(STATUS_COLORS[entry.status])}>{statusLabelFor(hobby, entry.status)}</span>
          {showType && <span className="tag">{displayLabel}</span>}
        </div>
        {entry.rating != null && (
          <p className="entry-card-line ink" style={accentVar(RANK)}>
            <Star size={13} aria-hidden="true" style={{ fill: 'currentColor' }} /> {entry.rating}/10
          </p>
        )}
        {recipe && (recipeTime || recipeDifficulty || recipe.meal_tags.length > 0 || entry.progress_current > 0) && (
          <p className="entry-card-line">
            {recipeTime && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={13} aria-hidden="true" /> {recipeTime}</span>}
            {recipeDifficulty && <span className="ink" style={accentVar(recipeDifficulty.color)}>{recipeDifficulty.label}</span>}
            {recipe.meal_tags.length > 0 && <span>{recipe.meal_tags.map((t) => MEAL_TAG_LABEL[t] ?? t).join(' · ')}</span>}
            {entry.progress_current > 0 && <span className="ink">Made {entry.progress_current}x</span>}
          </p>
        )}
        {progress !== null && !recipe && (
          <div style={{ marginTop: 8 }}>
            <div className="bar" style={{ height: 4 }} aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
            <p className="entry-card-line" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <span>{entry.progress_current} of {total} {progressUnit}</span>
              <span className="num">{progress}%</span>
            </p>
          </div>
        )}
      </div>
      {selectable && <span className="tile-check" aria-hidden="true" style={{ top: 10, bottom: 'auto' }}>{selected && <Check size={15} />}</span>}
    </div>
  )
  // A real link when it opens the entry, so it can go in a new tab; in select
  // mode the card itself is the toggle.
  if (selectable) {
    return (
      <button type="button" className="card-link entry-card-btn" aria-pressed={selected} onClick={() => onToggleSelect?.(entry.id)}>
        {body}
      </button>
    )
  }
  return <Link href={`/entry?id=${entry.id}`} className="card-link entry-card-link">{body}</Link>
}
