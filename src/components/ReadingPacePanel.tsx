'use client'

import { useEffect, useRef, useState } from 'react'
import { BookOpen, Play, Square } from 'lucide-react'
import { getProfile, setReadingPaceSetting } from '@/lib/db'
import { DEFAULT_READ_SEC_PER_PAGE, setReadingPace } from '@/lib/hours'
import { fmtDuration } from '@/lib/windows'

const ACCENT = '#22c55e'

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

  const card: React.CSSProperties = { background: 'var(--bg-card)', border: '1px solid var(--border-dim)', borderLeft: `3px solid ${ACCENT}`, padding: 20, marginBottom: 16 }
  const h2: React.CSSProperties = { fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: 'var(--text-hi)', letterSpacing: '0.05em', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }
  const small: React.CSSProperties = { fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-dim)', margin: '0 0 12px', lineHeight: 1.6 }
  const btn = (primary: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', fontFamily: 'var(--font-body)', fontSize: 12, fontWeight: 700, letterSpacing: '0.05em',
    color: primary ? ACCENT : 'var(--text-dim)', background: primary ? `${ACCENT}22` : 'transparent', border: `1px solid ${primary ? ACCENT : 'var(--border-dim)'}`, cursor: busy ? 'wait' : 'pointer',
  })

  return (
    <div style={card}>
      <h2 style={h2}><BookOpen size={15} style={{ color: ACCENT }} /> READING PACE</h2>
      <p style={small}>
        Time yourself reading one page of an ordinary book, and book estimates use your speed instead of the default {DEFAULT_READ_SEC_PER_PAGE} seconds a page.
        {' '}{saved
          ? <>Your pace: <strong style={{ color: 'var(--text-hi)' }}>{fmtSec(saved)} a page</strong>, {perHour(saved)} pages an hour, so a 300 page book is about {fmtDuration((300 * saved) / 60)}.</>
          : <>Not set yet.</>}
      </p>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
        <button onClick={toggleTimer} style={btn(startedAt != null)} aria-pressed={startedAt != null}>
          {startedAt == null ? <><Play size={13} /> Time a page</> : <><Square size={13} /> Stop at {fmtSec(elapsed)}</>}
        </button>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-dim)' }}>
          <input type="number" min={10} max={1200} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder={String(DEFAULT_READ_SEC_PER_PAGE)}
            aria-label="Seconds per page"
            style={{ width: 80, background: 'var(--bg-base)', border: '1px solid var(--border-dim)', borderLeft: `2px solid ${ACCENT}66`, padding: '9px 10px', color: 'var(--text-hi)', fontSize: 14, fontFamily: 'var(--font-body)', outline: 'none' }} />
          seconds a page
        </label>
        <button onClick={() => save(preview ?? (value.trim() ? NaN : null))} disabled={busy || startedAt != null} style={btn(true)}>Save</button>
        {saved != null && <button onClick={() => save(null)} disabled={busy} style={btn(false)}>Use default</button>}
      </div>

      {preview != null && preview !== saved && startedAt == null && (
        <p style={{ ...small, margin: '0 0 6px' }}>{fmtSec(preview)} a page is {perHour(preview)} pages an hour.</p>
      )}
      {msg && <p role="status" style={{ ...small, color: 'var(--text-mid)', margin: 0 }}>{msg}</p>}
    </div>
  )
}
