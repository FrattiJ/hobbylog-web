'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { insertSession, normalizeBacklogPriorities } from '@/lib/db'
import { updateEntry, type WebEntry } from '@/lib/entries'
import { logsByPosition, positionLabel, readBetween } from '@/lib/position'
import { formatDay, todayIso } from '@/lib/format'
import type { HobbyCategory, Session } from '@/types/database'
import { useToast } from '../Toast'

export interface LogResult { progress?: number; status?: string }

/**
 * The Log Session form, opened from the entry's summary. What it asks for
 * depends on what is being logged: games count the time itself as hours,
 * books ask where you got to, everything else how much you got through.
 */
export function LogPanel({ entry, progUnit, progressCurrent, effectiveTotal, status, isRecipe, onClose, onLogged }: {
  entry: WebEntry
  progUnit: string
  progressCurrent: number
  effectiveTotal: number | null
  status: string
  isRecipe: boolean
  onClose: () => void
  onLogged: (result: LogResult) => void
}) {
  const { error: toastError, success: toastSuccess } = useToast()
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [progress, setProgress] = useState('')
  const [notes, setNotes] = useState('')
  // Books log where you got to. "From" is blank until edited, meaning the
  // entry's current position.
  const [from, setFrom] = useState('')
  const [busy, setBusy] = useState(false)

  const isGame = entry.hobby_category === 'games'
  const isPercent = progUnit === '%'
  // Games: a session's time IS the hours played, so no separate progress field.
  // Percent hobbies advance via the checklist; % progress makes no sense to add.
  const showProgress = !isGame && !isPercent && !isRecipe
  const byPosition = showProgress && logsByPosition(entry)
  const posLabel = positionLabel(entry)

  async function log(e: React.FormEvent) {
    e.preventDefault()
    const dur = (parseInt(hours) || 0) * 60 + (parseInt(minutes) || 0)
    let prog = progress ? parseFloat(progress) : null
    // Books: the field holds the position reached, and the count read is the
    // gap from where the last log left off (or from an edited "From").
    let reached: number | null = null
    if (byPosition && progress) {
      const r = readBetween(from !== '' ? parseFloat(from) : progressCurrent, parseFloat(progress))
      if (!r.ok) { toastError(r.error); return }
      prog = r.read; reached = r.reached
    }
    if (isGame && dur > 0) prog = Math.round((dur / 60) * 10) / 10
    // Recipes count cooks: every log is one more time it was made.
    else if (isRecipe) prog = 1
    // Movies and audiobooks count minutes, so a sitting's length is its progress.
    else if (prog == null && dur > 0 && (entry.hobby_category === 'movies' || (entry.hobby_category === 'books' && entry.book_subtype === 'audiobook'))) prog = dur
    if (!dur && prog == null && !notes.trim()) { toastError('Add the time, how far you got, or a note.'); return }
    setBusy(true)
    try {
      await insertSession({ entry_id: entry.id, date: todayIso(), duration_minutes: dur || null, progress_logged: prog, notes: notes.trim() || null })
      const result: LogResult = {}
      if (prog && prog > 0) {
        const cur = reached != null
          ? Math.min(reached, effectiveTotal || Number.MAX_SAFE_INTEGER)
          : Math.round((progressCurrent + prog) * 10) / 10
        result.progress = cur
        // Cooking a recipe that was still on the to-try list means it is made.
        const firstCook = isRecipe && status !== 'completed'
        await updateEntry(entry.id, { progress_current: cur, ...(firstCook ? { status: 'completed', date_completed: entry.date_completed ?? todayIso() } : {}) })
        if (firstCook) { result.status = 'completed'; await normalizeBacklogPriorities(entry.hobby_category as HobbyCategory) }
      }
      toastSuccess(isRecipe ? 'Logged another cook' : 'Session logged')
      onLogged(result)
    } catch {
      toastError('Could not log that session. Try again.')
    }
    setBusy(false)
  }

  const hint = isRecipe
    ? 'Each log counts as one more time you made it. Time and notes are optional.'
    : isGame
      ? 'The time is added to your hours played.'
      : byPosition
        ? `How long you spent, and the ${posLabel.toLowerCase()} you got to.`
        : `How long you spent${showProgress ? `, and how much you got through` : ''}.`

  return (
    <form className="card" onSubmit={log} aria-labelledby="log-title">
      <div className="card-head" style={{ marginBottom: 6 }}>
        <h2 id="log-title" className="card-title">{isRecipe ? 'Log a cook' : 'Log a session'}</h2>
      </div>
      <p className="hint" style={{ marginBottom: 14 }}>{hint}</p>
      <div className="field-row">
        <div className="field">
          <label className="label" htmlFor="ls-h">Hours</label>
          <input id="ls-h" className="input input-num" type="number" inputMode="numeric" min={0} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" autoFocus />
        </div>
        <div className="field">
          <label className="label" htmlFor="ls-m">Minutes</label>
          <input id="ls-m" className="input input-num" type="number" inputMode="numeric" min={0} max={59} value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="0" />
        </div>
        {byPosition && (
          <>
            <div className="field">
              <label className="label" htmlFor="ls-from">From {posLabel.toLowerCase()}</label>
              <input id="ls-from" className="input input-num" type="number" inputMode="numeric" min={0} value={from} onChange={(e) => setFrom(e.target.value)} placeholder={String(progressCurrent)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="ls-to">Got to</label>
              <input id="ls-to" className="input input-num" type="number" inputMode="numeric" min={0} value={progress} onChange={(e) => setProgress(e.target.value)} placeholder={posLabel} />
            </div>
          </>
        )}
        {showProgress && !byPosition && (
          <div className="field">
            <label className="label" htmlFor="ls-prog">Progress (+{progUnit})</label>
            <input id="ls-prog" className="input input-num" type="number" inputMode="decimal" min={0} value={progress} onChange={(e) => setProgress(e.target.value)} placeholder="0" />
          </div>
        )}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label className="label" htmlFor="ls-note">Note (optional)</label>
        <input id="ls-note" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={isRecipe ? 'How did it turn out?' : 'Where you stopped, what happened'} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Logging…' : isRecipe ? 'I Made This' : 'Log Session'}</button>
      </div>
    </form>
  )
}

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
                {[time, gained].filter(Boolean).join(' · ')}
                {s.notes && <span style={{ display: 'block', color: 'var(--text-hi)', overflowWrap: 'anywhere' }}>{s.notes}</span>}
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
