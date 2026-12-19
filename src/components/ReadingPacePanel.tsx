'use client'

import { useEffect, useRef, useState } from 'react'
import { BookOpen, Play, Square } from 'lucide-react'
import { getProfile, setReadingPaceSetting } from '@/lib/db'
import { DEFAULT_READ_SEC_PER_PAGE, setReadingPace } from '@/lib/hours'
import { fmtDuration } from '@/lib/windows'


// Your reading pace, measured the simplest honest way: time yourself on one
// page. Every book estimate in the app (backlog hours, length filters, the plan,
// suggestions, the time left on a book) uses it in place of the 90 second default.

const perHour = (sec: number) => Math.round((3600 / sec) * 10) / 10
const fmtSec = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export default function ReadingPacePanel() {
  const [saved, setSaved] = useState<number | null>(null)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const tick = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    getProfile().then((p) => {
      setSaved(p.reading_sec_per_page)
      if (p.reading_sec_per_page) setValue(String(p.reading_sec_per_page))
    }).catch(() => {})
    return () => { if (tick.current) clearInterval(tick.current) }
  }, [])

  function toggleTimer() {
    if (startedAt == null) {
      const t = Date.now()
      setStartedAt(t); setElapsed(0); setMsg(null)
      tick.current = setInterval(() => setElapsed(Math.floor((Date.now() - t) / 1000)), 250)
    } else {
      if (tick.current) clearInterval(tick.current)
      const sec = Math.round((Date.now() - startedAt) / 1000)
      setStartedAt(null); setElapsed(sec); setValue(String(sec))
    }
  }

  async function save(next: number | null) {
    if (next != null && (!Number.isFinite(next) || next < 10 || next > 1200)) {
      setMsg('Enter a time between 10 seconds and 20 minutes a page.')
      return
    }
    setBusy(true); setMsg(null)
    try {
      await setReadingPaceSetting(next)
      setReadingPace(next)
      setSaved(next)
      if (next == null) setValue('')
      setMsg(next == null
        ? 'Back to the default pace.'
        : `Saved. Book estimates now use ${perHour(next)} pages an hour.`)
    } catch {
      setMsg('Could not save your pace. Please try again.')
    }
    setBusy(false)
  }

  const typed = parseInt(value, 10)
  const preview = Number.isFinite(typed) && typed >= 10 && typed <= 1200 ? typed : null

  return (
    <section className="card" aria-labelledby="pace-title">
      <h2 id="pace-title" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><BookOpen size={16} aria-hidden="true" /> Reading pace</h2>
      <p className="hint" style={{ margin: '4px 0 14px' }}>
        Time yourself reading one page of an ordinary book, and book estimates use your speed instead of the default {DEFAULT_READ_SEC_PER_PAGE} seconds a page.
        {' '}{saved
          ? <>Your pace: <strong style={{ color: 'var(--text-hi)' }}>{fmtSec(saved)} a page</strong>, {perHour(saved)} pages an hour, so a 300 page book is about {fmtDuration((300 * saved) / 60)}.</>
          : <>Not set yet.</>}
      </p>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={toggleTimer} aria-pressed={startedAt != null} disabled={busy}>
          {startedAt == null ? <><Play size={15} aria-hidden="true" /> Time a Page</> : <><Square size={15} aria-hidden="true" /> Stop at {fmtSec(elapsed)}</>}
        </button>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--text-dim)' }}>
          <input type="number" className="input input-num" min={10} max={1200} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)}
            placeholder={String(DEFAULT_READ_SEC_PER_PAGE)} aria-label="Seconds per page" style={{ width: 84 }} />
          seconds a page
        </label>
        <button type="button" className="btn btn-primary" onClick={() => save(preview ?? (value.trim() ? NaN : null))} disabled={busy || startedAt != null}>Save</button>
        {saved != null && <button type="button" className="btn btn-ghost" onClick={() => save(null)} disabled={busy}>Use the Default</button>}
      </div>

      {preview != null && preview !== saved && startedAt == null && (
        <p className="hint" style={{ marginTop: 10 }}>{fmtSec(preview)} a page is {perHour(preview)} pages an hour.</p>
      )}
      {msg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: '10px 0 0' }}>{msg}</p>}
    </section>
  )
}
