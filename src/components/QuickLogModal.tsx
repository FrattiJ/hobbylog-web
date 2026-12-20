'use client'

import { useEffect, useState } from 'react'
import { getAllEntries, getEntryById } from '@/lib/db'
import { HOBBY_MAP } from '@/lib/hobbies'
import type { Entry } from '@/types/database'
import { positionLabel } from '@/lib/position'
import { unitOf } from '@/lib/progress'
import { EMPTY_LOG, logKindOf, planLog, saveLog, type LogForm, type LogKind } from '@/lib/logSession'
import Dialog from './ui/Dialog'
import { accentVar } from './ui/accent'
import { useToast } from './Toast'

function hintFor(kind: LogKind, entry: Entry): string {
  if (kind === 'cook') return 'Each log counts as one more time you made it. Time and notes are optional.'
  if (kind === 'checklist') return 'Logs the time. The checklist on the entry moves how far along it is.'
  if (kind === 'hours') return 'The time is added to your hours played.'
  if (kind === 'position') return `How long you spent, and the ${positionLabel(entry).toLowerCase()} you got to.`
  return 'How long you spent, and how much you got through.'
}

// The one Log dialog: from Home, the sidebar, the phone's Log button and an
// entry's own page. Opened without an entry, it starts on a search.
export default function QuickLogModal({ entryId, onClose }: {
  /** Open straight onto this entry instead of the search. */
  entryId?: string
  onClose: () => void
}) {
  const { success: toastSuccess, error: toastError } = useToast()
  const [entries, setEntries] = useState<Entry[]>([])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Entry | null>(null)
  const [form, setForm] = useState<LogForm>(EMPTY_LOG)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const field = (key: keyof LogForm) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value })),
  })

  useEffect(() => {
    if (entryId) { getEntryById(entryId).then((e) => { if (e) setSelected(e) }); return }
    getAllEntries().then((e) => setEntries(e.filter((x) => x.status !== 'completed' && x.status !== 'dropped')))
  }, [entryId])

  const searching = query.trim().length >= 2
  // Before a search, what is underway, most recently touched first: the entry
  // being logged is nearly always one of these.
  const matches = searching
    ? entries.filter((e) => e.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)
    : entries.filter((e) => e.status === 'in_progress').slice(0, 5)

  const kind = selected ? logKindOf(selected) : null
  const isCook = kind === 'cook'

  async function log() {
    if (!selected) return
    const plan = planLog(selected, form)
    if ('error' in plan) { setError(plan.error); return }
    setError(null)
    setBusy(true)
    try {
      await saveLog(selected, plan)
      toastSuccess(isCook ? `Logged another cook of ${selected.title}` : `Logged a session on ${selected.title}`)
      onClose()
    } catch {
      toastError('Could not log that session. Try again.')
      setBusy(false)
    }
  }

  const hobby = selected ? HOBBY_MAP[selected.hobby_category] : null

  return (
    <Dialog title={isCook ? 'Log a cook' : 'Log a session'} onClose={onClose} width={460}
      footer={selected ? (
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={log} disabled={busy}>{busy ? 'Logging…' : isCook ? 'I Made This' : 'Log Session'}</button>
        </>
      ) : undefined}>
      {!selected ? (
        entryId ? <p className="muted" style={{ margin: 0 }}>Loading…</p> : (
          <div className="field">
            <label className="label" htmlFor="log-find">Which entry?</label>
            <input id="log-find" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search what you have going" autoFocus autoComplete="off" />
            {searching && matches.length === 0 && (
              <p className="hint">Nothing in progress, on your backlog or wishlist matches that.</p>
            )}
            {!searching && matches.length > 0 && <p className="hint" style={{ marginTop: 10 }}>In progress</p>}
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

          {kind && <p className="hint">{hintFor(kind, selected)}</p>}

          <div className="field-row">
            <div className="field">
              <label className="label" htmlFor="log-h">Hours</label>
              <input id="log-h" className="input input-num" type="number" inputMode="numeric" min={0} placeholder="0" autoFocus {...field('hours')} />
            </div>
            <div className="field">
              <label className="label" htmlFor="log-m">Minutes</label>
              <input id="log-m" className="input input-num" type="number" inputMode="numeric" min={0} max={59} placeholder="0" {...field('minutes')} />
            </div>
            {kind === 'position' && (<>
              <div className="field">
                <label className="label" htmlFor="log-from">From {positionLabel(selected).toLowerCase()}</label>
                <input id="log-from" className="input input-num" type="number" inputMode="numeric" min={0} placeholder={String(selected.progress_current || 0)} {...field('from')} />
              </div>
              <div className="field">
                <label className="label" htmlFor="log-to">Got to</label>
                <input id="log-to" className="input input-num" type="number" inputMode="numeric" min={0} placeholder={positionLabel(selected)} {...field('amount')} />
              </div>
            </>)}
            {(kind === 'amount' || kind === 'minutes') && (
              <div className="field">
                <label className="label" htmlFor="log-prog">Progress (+{unitOf(selected)})</label>
                <input id="log-prog" className="input input-num" type="number" inputMode="decimal" min={0} placeholder="0" {...field('amount')} />
              </div>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="log-note">Note (optional)</label>
            <input id="log-note" className="input" placeholder={isCook ? 'How did it turn out?' : 'Where you stopped, what happened'} {...field('notes')} />
            {!isCook && <p className="hint">Your latest note shows as where you left off.</p>}
          </div>
          {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: 'var(--danger)' }}>{error}</p>}
        </div>
      )}
    </Dialog>
  )
}
