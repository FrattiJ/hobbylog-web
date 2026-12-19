'use client'

import { Trash2, Plus, Trophy, Check } from 'lucide-react'
import { accentVar, ink } from '@/components/ui/accent'
import type { Exercise, TrackingType, WorkoutSet } from '@/types/fitness'
import type { DatedSet } from '@/lib/fitness/db'
import { parseDuration, fmtDuration, prsBrokenBy, personalRecords, PR_LABELS, type PrValue } from '@/lib/fitness/calc'
import { Input, Button, ACCENT } from './ui'

// A set as it exists while you're typing: strings, so a half-entered "1:3" isn't
// thrown away mid-keystroke. Parsed to numbers only on save.
export interface DraftSet {
  key: string
  reps: string
  weight: string
  duration: string
  distance: string
  warmup: boolean
  /** Ticked off: done, as in Strong or Hevy. Ticking starts the rest timer. */
  done?: boolean
  /** The fields ticking filled in from last time, cleared again if it is unticked. */
  autoFilled?: string[]
}

export function emptySet(): DraftSet {
  return { key: Math.random().toString(36).slice(2), reps: '', weight: '', duration: '', distance: '', warmup: false }
}

export function draftHasData(s: DraftSet): boolean {
  return !!(s.reps.trim() || s.weight.trim() || s.duration.trim() || s.distance.trim())
}

// Turn a draft row into the numbers the DB stores, keeping only the fields that
// this tracking type actually measures.
export function draftToSet(t: TrackingType, s: DraftSet) {
  const num = (v: string) => { const n = parseFloat(v); return v.trim() && !isNaN(n) ? n : null }
  return {
    reps: t === 'weight_reps' || t === 'reps' ? num(s.reps) : null,
    weight: t === 'weight_reps' || t === 'reps' ? num(s.weight) : null,
    seconds: t === 'time' || t === 'time_distance' ? parseDuration(s.duration) : null,
    distance: t === 'time_distance' ? num(s.distance) : null,
    rpe: null,
    is_warmup: s.warmup,
  }
}

// What the routine asked for on this exercise. Shown greyed when there's no
// previous session to ghost instead, so loading a routine you built with 3x8
// doesn't read as an empty grid.
export interface SetTargets {
  // Seeds how many rows the grid starts with; the other two are placeholders.
  sets: number | null
  reps: number | null
  seconds: number | null
}

interface Column {
  key: keyof DraftSet
  label: string
  placeholder: (ghost: DatedSet | undefined, target: SetTargets | null) => string
}

// Which inputs each tracking type shows. This is the whole reason a run doesn't
// ask you for "1 set of 30:00 lbs".
//
// Placeholder precedence is last session, then the routine target, then a dash.
// Weight and distance have no target to fall back on -- a routine says how many
// reps to do, never how much to load.
const COLUMNS: Record<TrackingType, Column[]> = {
  weight_reps: [
    { key: 'reps', label: 'Reps', placeholder: (g, t) => (g?.reps != null ? String(g.reps) : t?.reps != null ? String(t.reps) : '—') },
    { key: 'weight', label: 'lbs', placeholder: (g) => (g?.weight != null ? String(g.weight) : '—') },
  ],
  reps: [
    { key: 'reps', label: 'Reps', placeholder: (g, t) => (g?.reps != null ? String(g.reps) : t?.reps != null ? String(t.reps) : '—') },
    { key: 'weight', label: '+ lbs', placeholder: (g) => (g?.weight ? String(g.weight) : 'bw') },
  ],
  time: [
    { key: 'duration', label: 'Time', placeholder: (g, t) => (g?.seconds != null ? fmtDuration(g.seconds) : t?.seconds != null ? fmtDuration(t.seconds) : 'mm:ss') },
  ],
  time_distance: [
    { key: 'duration', label: 'Time', placeholder: (g, t) => (g?.seconds != null ? fmtDuration(g.seconds) : t?.seconds != null ? fmtDuration(t.seconds) : 'mm:ss') },
    { key: 'distance', label: 'miles', placeholder: (g) => (g?.distance != null ? String(g.distance) : '—') },
  ],
}

export default function SetGrid({ exercise, sets, lastSets, records, targets = null, onChange, onDone, onUndone }: {
  exercise: Exercise
  sets: DraftSet[]
  // Last session's sets, shown as ghost placeholders so you know what to beat.
  lastSets: DatedSet[]
  records: PrValue[]
  // The routine's targets, used as placeholders when there's no session to ghost.
  targets?: SetTargets | null
  onChange: (sets: DraftSet[]) => void
  /** A set was just ticked off, with any records it broke. */
  onDone?: (broken: PrValue['kind'][]) => void
  /** A tick was taken back. */
  onUndone?: () => void
}) {
  const cols = COLUMNS[exercise.tracking_type]
  // Number fields: wide enough for "1:23:45" and a thumb, no wider. On a
  // desktop card 1fr columns stretched each one to 400px.
  const grid = `28px ${cols.map(() => 'minmax(64px, 150px)').join(' ')} 44px 34px`

  const update = (key: string, patch: Partial<DraftSet>) =>
    onChange(sets.map((s) => (s.key === key ? { ...s, ...patch } : s)))

  // Ticking an empty row logs what it shows: last time's numbers, or the
  // routine's target, so repeating a session is one tap a set.
  function tick(s: DraftSet, i: number) {
    if (s.done) {
      const cleared: Partial<DraftSet> = { done: false, autoFilled: [] }
      for (const k of s.autoFilled ?? []) (cleared as Record<string, string>)[k] = ''
      update(s.key, cleared)
      onUndone?.()
      return
    }
    const filled: DraftSet = { ...s, done: true, autoFilled: [] }
    for (const c of cols) {
      if ((s[c.key] as string).trim()) continue
      const shown = c.placeholder(lastSets[i], targets)
      if (shown && shown !== '—' && shown !== 'mm:ss' && shown !== 'bw') {
        (filled[c.key] as string) = shown
        filled.autoFilled!.push(c.key)
      }
    }
    update(s.key, filled)
    if (!draftHasData(filled)) return
    // A record means beating the best before today and the best of this
    // session so far; with no history yet there is nothing to beat.
    const type = exercise.tracking_type
    const candidate = draftToSet(type, filled)
    const sessionBest = personalRecords(exercise,
      sets.filter((x) => x.done && x.key !== s.key && draftHasData(x)).map((x) => ({ ...draftToSet(type, x), id: x.key }) as WorkoutSet), () => null)
    const sessionBroken = new Set(prsBrokenBy(type, candidate, sessionBest))
    onDone?.(records.length === 0 ? [] : prsBrokenBy(type, candidate, records).filter((k) => sessionBroken.has(k)))
  }

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: grid, gap: 6, padding: '0 0 5px', fontSize: 13, fontWeight: 500,
        color: 'var(--text-dim)', borderBottom: '1px solid var(--border-dim)', marginBottom: 7 }}>
        <span style={{ textAlign: 'center' }}>#</span>
        {cols.map((c) => <span key={c.key}>{c.label}</span>)}
        <span style={{ textAlign: 'center' }}>Done</span>
        <span />
      </div>

      {sets.map((s, i) => {
        const ghost = lastSets[i]
        const broken = draftHasData(s)
          ? prsBrokenBy(exercise.tracking_type, draftToSet(exercise.tracking_type, s), records)
          : []
        return (
          <div key={s.key} className={`set-row${s.done ? ' done' : ''}`} style={{ gridTemplateColumns: grid }}>
            <button type="button" className="set-num" onClick={() => update(s.key, { warmup: !s.warmup })}
              aria-pressed={s.warmup} aria-label={s.warmup ? `Set ${i + 1} is a warm-up. Make it a working set` : `Set ${i + 1}. Mark as a warm-up`}
              title="Tap to mark a warm-up. Warm-ups never count as records">
              {s.warmup ? 'W' : i + 1}
            </button>

            {cols.map((c) => (
              <Input
                key={c.key}
                value={s[c.key] as string}
                onChange={(e) => update(s.key, { [c.key]: e.target.value } as Partial<DraftSet>)}
                placeholder={c.placeholder(ghost, targets)}
                inputMode={c.key === 'duration' ? 'text' : 'decimal'}
                style={{ padding: '7px 8px', textAlign: 'center' }}
              />
            ))}

            <button type="button" className="set-check" onClick={() => tick(s, i)} aria-pressed={!!s.done}
              aria-label={s.done ? `Set ${i + 1} done. Undo` : `Mark set ${i + 1} done`}>
              <Check size={18} aria-hidden="true" />
            </button>

            <button
              onClick={() => onChange(sets.filter((x) => x.key !== s.key))}
              title="Remove set"
              style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 4 }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#f15959' }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-mute)' }}
 aria-label="Remove set">
              <Trash2 size={13} />
            </button>

            {broken.length > 0 && (
              <span className="ink" style={{ gridColumn: '2 / -1', display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, marginTop: -2, marginBottom: 3, ...accentVar('#eab308') }}>
                <Trophy size={10} /> {broken.map((k) => PR_LABELS[k]).join(' · ')} PR
              </span>
            )}
          </div>
        )
      })}

      <Button
        variant="ghost" style={{ width: '100%', marginTop: 4, borderLeft: '1px dashed var(--border-dim)' }}
        onClick={() => onChange([...sets, emptySet()])}
      >
        <Plus size={12} /> Add Set
      </Button>
    </div>
  )
}
