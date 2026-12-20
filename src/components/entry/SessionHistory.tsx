'use client'

import { Trash2 } from 'lucide-react'
import { formatDay } from '@/lib/format'
import type { Session } from '@/types/database'

/** Every sitting logged on the entry, newest first, each removable. */
export function SessionHistory({ sessions, isRecipe, onDelete }: {
  sessions: Session[]
  isRecipe: boolean
  onDelete: (s: Session) => void
}) {
  if (sessions.length === 0) return null
  return (
    <section className="card" aria-labelledby="sessions-title">
      <div className="card-head">
        <h2 id="sessions-title" className="card-title">{isRecipe ? 'Cooks' : 'Sessions'}</h2>
        <span className="muted small">{sessions.length} logged</span>
      </div>
      <ul className="rows">
        {sessions.map((s) => {
          const time = s.duration_minutes ? `${Math.floor(s.duration_minutes / 60)}h ${s.duration_minutes % 60}m` : null
          const gained = s.progress_logged && !isRecipe ? `+${s.progress_logged}` : null
          return (
            <li key={s.id} className="row" style={{ background: 'var(--bg-base)' }}>
              <span className="muted small" style={{ flexShrink: 0, minWidth: 86 }}>{formatDay(s.date)}</span>
              <span className="row-main" style={{ fontSize: 14, color: 'var(--text-mid)' }}>
                {[time, gained, s.source === 'github' ? 'From GitHub' : null].filter(Boolean).join(' · ')}
                {s.notes && <span style={{ display: 'block', color: 'var(--text-hi)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{s.notes}</span>}
              </span>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => onDelete(s)} aria-label={`Delete the session from ${formatDay(s.date)}`}>
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
