'use client'

import { useEffect, useState } from 'react'
import { getAllEntries, getEntryById, insertSession, updateEntry, normalizeBacklogPriorities } from '@/lib/db'
import { HOBBY_MAP } from '@/lib/hobbies'
import type { Entry } from '@/types/database'
import { todayIso } from '@/lib/format'
import { logsByPosition, positionLabel, readBetween } from '@/lib/position'
import Dialog from './ui/Dialog'
import { accentVar } from './ui/accent'
import { useToast } from './Toast'

export default function QuickLogModal({ entryId, onClose, onLogged }: {
  /** Open straight onto this entry instead of the search. */
  entryId?: string
  onClose: () => void
  onLogged?: () => void
}) {
  const { success: toastSuccess, error: toastError } = useToast()
  const [entries, setEntries] = useState<Entry[]>([])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Entry | null>(null)
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [progress, setProgress] = useState('')
  const [notes, setNotes] = useState('')
  // Books: where you got to, and (blank = current position) where you started.
  const [from, setFrom] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (entryId) { getEntryById(entryId).then((e) => { if (e) setSelected(e) }); return }
    getAllEntries().then((e) => setEntries(e.filter((x) => x.status !== 'completed' && x.status !== 'dropped')))
  }, [entryId])

  const matches = query.trim().length >= 2
    ? entries.filter((e) => e.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)
    : []

  async function log() {
    if (!selected) return
    const dur = (parseInt(hours) || 0) * 60 + (parseInt(minutes) || 0)
    let prog = progress ? parseFloat(progress) : null
    const byPosition = logsByPosition(selected)
    let reached: number | null = null
    if (byPosition && prog != null) {
      const r = readBetween(from !== '' ? parseFloat(from) : (selected.progress_current || 0), prog)
      if (!r.ok) { setError(r.error); return }
      prog = r.read; reached = r.reached
    }
    if (!dur && prog == null) { setError('Add the time you spent or how far you got.'); return }
    setError(null)
    setBusy(true)
    const date = todayIso()
    try {
      await insertSession({ entry_id: selected.id, date, duration_minutes: dur || null, progress_logged: prog, notes: notes.trim() || null })
      const update: Record<string, unknown> = {}
      // A session on something still waiting (backlog or wishlist) means it has started.
      const waiting = selected.status === 'backlog' || selected.status === 'wishlist'
      if (waiting) { update.status = 'in_progress'; update.date_started = date }
      let inc = prog
      // Where the session's length IS the progress, don't ask for the same
      // number twice: games count hours, movies and audiobooks count minutes.
      const isAudiobook = selected.hobby_category === 'books' && selected.book_subtype === 'audiobook'
      if (selected.hobby_category === 'games' && prog == null && dur) inc = Math.round((dur / 60) * 10) / 10
      else if ((selected.hobby_category === 'movies' || isAudiobook) && prog == null && dur) inc = dur
      if (inc && inc > 0) {
        const total = selected.progress_total || (selected.hobby_category === 'games' && selected.metadata?.time_to_beat ? Number(selected.metadata.time_to_beat) : null) || Number.MAX_SAFE_INTEGER
        update.progress_current = reached != null
          ? Math.min(reached, total)
          : Math.round(Math.min((selected.progress_current || 0) + inc, total) * 10) / 10
      }
      if (Object.keys(update).length) await updateEntry(selected.id, update)
      // Logging moves a backlog item to In Progress — close the rank gap it leaves.
      if (selected.status === 'backlog') await normalizeBacklogPriorities(selected.hobby_category)
      toastSuccess(`Logged a session on ${selected.title}`)
      onLogged?.()
      onClose()
    } catch {
      toastError('Could not log that session. Try again.')
      setBusy(false)
    }
  }

  const hobby = selected ? HOBBY_MAP[selected.hobby_category] : null
  const unit = hobby?.progressUnit ?? 'progress'

  return (
    <Dialog title="Log a session" onClose={onClose} width={460}
      footer={selected ? (
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={log} disabled={busy}>{busy ? 'Logging…' : 'Log Session'}</button>
        </>
      ) : undefined}>
      {!selected ? (
        entryId ? <p className="muted" style={{ margin: 0 }}>Loading…</p> : (
          <div className="field">
            <label className="label" htmlFor="log-find">Which entry?</label>
            <input id="log-find" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search what you have going" autoFocus autoComplete="off" />
            {query.trim().length >= 2 && matches.length === 0 && (
              <p className="hint">Nothing in progress, on your backlog or wishlist matches that.</p>
            )}
            {matches.length > 0 && (
              <ul className="rows" style={{ marginTop: 6 }}>
                {matches.map((e) => {
                  const h = HOBBY_MAP[e.hobby_category]
                  return (
                    <li key={e.id}>
                      <button type="button" className="row" onClick={() => setSelected(e)}
                        style={{ width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', ...accentVar(h?.accent ?? '#a577f2') }}>
                        <span className="row-main"><span className="row-title" style={{ display: 'block' }}>{e.title}</span></span>
                        <span className="tag">{h?.label ?? e.hobby_category}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...accentVar(hobby?.accent ?? '#a577f2') }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {selected.cover_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.cover_url} alt="" width={36} height={54} style={{ width: 36, height: 54, objectFit: 'cover', flexShrink: 0 }} />
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-hi)' }}>{selected.title}</p>
              <p className="ink small" style={{ margin: '2px 0 0' }}>{hobby?.label}</p>
            </div>
            {!entryId && <button type="button" className="link-btn" onClick={() => setSelected(null)}>Change</button>}
          </div>

          <div className="field-row">
            <div className="field">
              <label className="label" htmlFor="log-h">Hours</label>
              <input id="log-h" className="input input-num" type="number" inputMode="numeric" min={0} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" autoFocus />
            </div>
            <div className="field">
              <label className="label" htmlFor="log-m">Minutes</label>
              <input id="log-m" className="input input-num" type="number" inputMode="numeric" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="0" />
            </div>
            {logsByPosition(selected) ? (<>
              <div className="field">
                <label className="label" htmlFor="log-from">From {positionLabel(selected).toLowerCase()}</label>
                <input id="log-from" className="input input-num" type="number" inputMode="numeric" min={0} value={from} onChange={(e) => setFrom(e.target.value)} placeholder={String(selected.progress_current || 0)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="log-to">Got to</label>
                <input id="log-to" className="input input-num" type="number" inputMode="numeric" min={0} value={progress} onChange={(e) => setProgress(e.target.value)} placeholder={positionLabel(selected)} />
              </div>
            </>) : selected.hobby_category !== 'games' && (
              <div className="field">
                <label className="label" htmlFor="log-prog">Progress (+{unit})</label>
                <input id="log-prog" className="input input-num" type="number" inputMode="decimal" min={0} value={progress} onChange={(e) => setProgress(e.target.value)} placeholder="0" />
              </div>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="log-note">Note (optional)</label>
            <input id="log-note" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where you stopped, what happened" />
            <p className="hint">Your latest note shows as where you left off.</p>
          </div>
          {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: 'var(--danger)' }}>{error}</p>}
        </div>
      )}
    </Dialog>
  )
}
