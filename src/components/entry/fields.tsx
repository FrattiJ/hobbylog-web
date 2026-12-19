'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/**
 * Save a piece of text a moment after it stops changing, and once more when
 * the page goes away, so writing never needs a Save button and leaving never
 * loses the last sentence.
 */
export function useAutosave(value: string, save: (v: string) => Promise<void>, delayMs = 900) {
  const [state, setState] = useState<SaveState>('idle')
  const stored = useRef(value)
  const latest = useRef(value)
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save }, [save])

  const flush = useCallback(async () => {
    const v = latest.current
    if (v === stored.current) return
    setState('saving')
    try {
      await saveRef.current(v)
      stored.current = v
      setState(latest.current === v ? 'saved' : 'saving')
    } catch {
      setState('error')
    }
  }, [])

  useEffect(() => {
    latest.current = value
    if (value === stored.current) return
    const timer = setTimeout(flush, delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs, flush])

  // Leaving the page, by link or by closing the tab, writes what is pending.
  useEffect(() => {
    const pending = () => { if (latest.current !== stored.current) void flush() }
    window.addEventListener('pagehide', pending)
    return () => { window.removeEventListener('pagehide', pending); pending() }
  }, [flush])

  return { state, flush }
}

export function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry?: () => void }) {
  return (
    <span className="save-state" data-state={state} role="status" aria-live="polite">
      {state === 'saving' && 'Saving…'}
      {state === 'saved' && 'Saved'}
      {state === 'error' && (
        <>Not saved. {onRetry && <button type="button" className="link-btn" style={{ fontSize: 13, color: 'inherit' }} onClick={onRetry}>Try again</button>}</>
      )}
    </span>
  )
}

/**
 * A number that saves itself when you leave the field or press Enter. Escape
 * puts back the stored value. An empty field means "not set" (null).
 */
export function NumberField({ id, value, onCommit, label, min = 0, max, step = 1, width = 84, placeholder = '0' }: {
  id?: string
  value: number | null
  onCommit: (v: number | null) => void
  label: string
  min?: number
  max?: number
  step?: number
  width?: number
  placeholder?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  // Escape blurs the field too; this stops that blur from saving what was undone.
  const cancelled = useRef(false)
  const shown = draft ?? (value == null ? '' : String(value))

  function commit() {
    if (cancelled.current) { cancelled.current = false; return }
    if (draft === null) return
    setDraft(null)
    if (draft.trim() === '') { if (value !== null) onCommit(null); return }
    const n = Number(draft)
    if (isNaN(n)) return
    const clamped = Math.min(max ?? Infinity, Math.max(min, n))
    if (clamped !== value) onCommit(clamped)
  }

  return (
    <input id={id} className="input input-sm input-num" type="number" inputMode="decimal"
      min={min} max={max} step={step} value={shown} placeholder={placeholder} aria-label={label}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { cancelled.current = true; setDraft(null); e.currentTarget.blur() }
      }}
      style={{ width }} />
  )
}
