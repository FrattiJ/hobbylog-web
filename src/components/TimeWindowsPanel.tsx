'use client'

import { useEffect, useState } from 'react'
import { CalendarClock, Plus, Trash2, CalendarArrowDown, Eye, EyeOff } from 'lucide-react'
import {
  getTimeWindows, insertTimeWindow, updateTimeWindow, deleteTimeWindow, WINDOWS_CHANGED_EVENT,
} from '@/lib/db'
import {
  DAY_SHORT, fmtDuration, hobbyMinutes, spanMinutes, weeklyHobbyHours, longestWindowHours,
  windowsToIcs, MAX_SPAN_MIN, type TimeWindow,
} from '@/lib/windows'


// The share presets. A free-form percentage invites false precision about a block
// you're guessing at anyway; four choices covers "mine", "mostly mine", "split"
// and "I get a third of this".
const SHARES: Array<{ value: number; label: string }> = [
  { value: 1, label: 'All' },
  { value: 0.75, label: '¾' },
  { value: 0.5, label: '½' },
  { value: 0.33, label: '⅓' },
]

/** "18:15" <-> minutes from midnight, for <input type="time">. */
const toTimeValue = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
const fromTimeValue = (v: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v)
  if (!m) return null
  const min = Number(m[1]) * 60 + Number(m[2])
  return min >= 0 && min <= 1439 ? min : null
}

/**
 * A block entered as 7:30pm-12:30am has an end time earlier than its start, which
 * every person means as "the next morning" and no naive reading does. Rolling the
 * end past 1440 keeps one late evening as one row.
 */
function resolveEnd(startMin: number, endRaw: number): number {
  const end = endRaw <= startMin ? endRaw + 1440 : endRaw
  return Math.min(end, startMin + MAX_SPAN_MIN)
}

export default function TimeWindowsPanel() {
  const [rows, setRows] = useState<TimeWindow[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const load = () => { getTimeWindows().then(setRows).catch(() => setRows([])) }
    load()
    window.addEventListener(WINDOWS_CHANGED_EVENT, load)
    return () => window.removeEventListener(WINDOWS_CHANGED_EVENT, load)
  }, [])

  // Write through to the row, but keep the local copy authoritative for the input
  // so a slow round trip can't yank the field out from under what's being typed.
  async function patch(id: string, p: Partial<TimeWindow>) {
    setRows((cur) => (cur ?? []).map((w) => (w.id === id ? { ...w, ...p } : w)))
    setErr(null)
    try { await updateTimeWindow(id, p) } catch { setErr('Could not save that change.') }
  }

  async function addRow() {
    setBusy(true); setErr(null)
    try {
      // A weekday evening: the block most people are actually defending.
      await insertTimeWindow({ label: null, day_of_week: 3, start_min: 19 * 60, end_min: 21 * 60, share: 1, active: true })
      setRows(await getTimeWindows())
    } catch { setErr('Could not add a window.') }
    setBusy(false)
  }

  async function removeRow(id: string) {
    setRows((cur) => (cur ?? []).filter((w) => w.id !== id))
    try { await deleteTimeWindow(id) } catch { setErr('Could not delete that window.'); setRows(await getTimeWindows()) }
  }

  async function exportIcs() {
    const { download } = await import('@/lib/exportData')
    const ics = windowsToIcs(rows ?? [])
    download(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), 'hobby-time.ics')
  }

  const list = rows ?? []
  const weekly = weeklyHobbyHours(list)
  const longest = longestWindowHours(list)

  return (
    <section className="card" aria-labelledby="windows-title">
      <div className="card-head" style={{ marginBottom: 4, justifyContent: 'flex-start' }}>
        <h2 id="windows-title" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CalendarClock size={16} aria-hidden="true" /> Hobby time</h2>
        {weekly > 0 && <span className="muted small">{weekly} h a week, longest sitting {longest} h</span>}
      </div>
      <p className="hint" style={{ marginBottom: 14 }}>The blocks you reliably have free each week, so What Next knows what fits tonight.</p>

      {rows === null ? (
        <p className="hint">Loading…</p>
      ) : list.length === 0 ? (
        <p className="hint" style={{ marginBottom: 14 }}>Nothing set yet. Add the windows you would defend.</p>
      ) : (
        <ul className="rows" style={{ marginBottom: 14 }}>
          {list.map((w) => {
            const span = spanMinutes(w)
            const hobby = hobbyMinutes(w)
            const crosses = w.end_min >= 1440
            return (
              <li key={w.id} className="card" style={{ background: 'var(--bg-base)', padding: '10px 12px', opacity: w.active ? 1 : 0.6 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select className="select input-sm" aria-label="Day" value={w.day_of_week} onChange={(e) => patch(w.id, { day_of_week: Number(e.target.value) })} style={{ width: 84 }}>
                    {DAY_SHORT.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </select>
                  <input type="time" className="input input-sm" aria-label="Start time" value={toTimeValue(w.start_min)} step={900} style={{ width: 118 }}
                    onChange={(e) => {
                      const start = fromTimeValue(e.target.value)
                      if (start == null) return
                      patch(w.id, { start_min: start, end_min: resolveEnd(start, w.end_min % 1440) })
                    }} />
                  <span className="muted small">to</span>
                  <input type="time" className="input input-sm" aria-label="End time" value={toTimeValue(w.end_min)} step={900} style={{ width: 118 }}
                    onChange={(e) => {
                      const end = fromTimeValue(e.target.value)
                      if (end == null) return
                      patch(w.id, { end_min: resolveEnd(w.start_min, end) })
                    }} />
                  {crosses && <span className="muted small" title="Runs past midnight into the next day">next day</span>}
                  <input className="input input-sm" value={w.label ?? ''} placeholder="Label (optional)" maxLength={40} aria-label="Label (optional)" style={{ flex: '1 1 130px', minWidth: 0, width: 'auto' }}
                    onChange={(e) => setRows((cur) => (cur ?? []).map((x) => (x.id === w.id ? { ...x, label: e.target.value } : x)))}
                    onBlur={(e) => patch(w.id, { label: e.target.value })} />
                  <button type="button" className="btn btn-icon btn-sm" onClick={() => patch(w.id, { active: !w.active })}
                    title={w.active ? 'Pause this window (keeps it for later)' : 'Use this window again'}
                    aria-label={w.active ? 'Pause this window (keeps it for later)' : 'Use this window again'}>
                    {w.active ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                  </button>
                  <button type="button" className="btn btn-icon btn-sm btn-ghost" onClick={() => removeRow(w.id)} title="Delete this window" aria-label="Delete this window">
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>

                {/* The share factor, with the number it produces spelled out. */}
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
                  <span className="label" id={`share-${w.id}`}>Hobby share</span>
                  <div className="chips" role="group" aria-labelledby={`share-${w.id}`}>
                    {SHARES.map((sh) => (
                      <button key={sh.value} type="button" className="chip" aria-pressed={Math.abs(w.share - sh.value) < 0.02} onClick={() => patch(w.id, { share: sh.value })}
                        style={{ minHeight: 30, padding: '0 10px', fontSize: 13 }}>{sh.label}</button>
                    ))}
                  </div>
                  <span className="muted small">
                    {hobby === span ? `${fmtDuration(span)} of hobby time` : `About ${fmtDuration(hobby)} of ${fmtDuration(span)}, the rest shared with everything else`}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={addRow} disabled={busy}><Plus size={15} aria-hidden="true" /> Add a Window</button>
        {list.some((w) => w.active) && (
          <button type="button" className="btn btn-ghost" onClick={exportIcs} title="Download these blocks as a weekly-recurring .ics for your own calendar">
            <CalendarArrowDown size={15} aria-hidden="true" /> Export to Calendar (.ics)
          </button>
        )}
      </div>

      {err && <p role="alert" style={{ fontSize: 14, color: 'var(--danger)', margin: '12px 0 0' }}>{err}</p>}
    </section>
  )
}
