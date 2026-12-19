'use client'

import { useCallback, useEffect, useState } from 'react'
import { fmtDuration } from '@/lib/fitness/calc'

// The rest between sets: starts when a set is ticked off, counts down along the
// bottom of the screen, and buzzes the phone when it is time to go again. The
// length you settle on is remembered.

const LENGTH_KEY = 'fitness-rest-seconds'
const DEFAULT_SECONDS = 90

function storedLength(): number {
  if (typeof window === 'undefined') return DEFAULT_SECONDS
  const n = Number(localStorage.getItem(LENGTH_KEY))
  return Number.isFinite(n) && n >= 15 && n <= 600 ? n : DEFAULT_SECONDS
}

export function useRestTimer() {
  const [length, setLength] = useState(storedLength)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (endsAt == null) return
    const t = setInterval(() => {
      const at = Date.now()
      setNow(at)
      if (at >= endsAt) {
        setEndsAt(null)
        navigator.vibrate?.([200, 100, 200])
      }
    }, 250)
    return () => clearInterval(t)
  }, [endsAt])

  const start = useCallback(() => { setNow(Date.now()); setEndsAt(Date.now() + length * 1000) }, [length])
  const skip = useCallback(() => setEndsAt(null), [])
  const adjust = useCallback((by: number) => {
    setLength((l) => {
      const next = Math.min(600, Math.max(15, l + by))
      localStorage.setItem(LENGTH_KEY, String(next))
      return next
    })
    setEndsAt((e) => (e == null ? e : Math.max(Date.now() + 1000, e + by * 1000)))
  }, [])

  return { running: endsAt != null, left: endsAt == null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000)), length, start, skip, adjust }
}

export default function RestTimer({ timer }: { timer: ReturnType<typeof useRestTimer> }) {
  if (!timer.running) return null
  const pct = Math.min(100, (timer.left / timer.length) * 100)
  return (
    <div className="rest-timer" role="timer" aria-live="off" aria-label={`Rest, ${timer.left} seconds left`}>
      <span className="rest-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
      <span className="rest-label">Rest</span>
      <span className="rest-left num">{fmtDuration(timer.left)}</span>
      <span className="rest-actions">
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => timer.adjust(-15)} aria-label="15 seconds shorter">−15</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => timer.adjust(15)} aria-label="15 seconds longer">+15</button>
        <button type="button" className="btn btn-sm" onClick={timer.skip}>Skip</button>
      </span>
    </div>
  )
}
