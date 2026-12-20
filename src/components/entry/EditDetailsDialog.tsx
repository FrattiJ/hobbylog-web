'use client'

import { useState } from 'react'
import { Eye, EyeOff, RefreshCw, RotateCcw, Trash2, X } from 'lucide-react'
import Dialog from '../ui/Dialog'
import { useConfirm } from '../ConfirmDialog'
import { useToast } from '../Toast'
import { updateEntry, deleteEntry, refetchDetails, patchEntryMetadata, type WebEntry } from '@/lib/entries'
import { normalizeBacklogPriorities } from '@/lib/db'
import { statusLabelFor, type HobbyConfig } from '@/lib/hobbies'
import { searchTypeFor } from '@/lib/search'
import { formatDay, todayIso, isoDayOf, dayToTimestamp } from '@/lib/format'
import { pastFinishesOf, sortPast, ordinal, type PastFinish } from '@/lib/finishes'
import { parseRepo } from '@/lib/github/commits'
import { setRepoLink } from '@/lib/github/hook'
import type { HobbyCategory } from '@/types/database'

interface Draft {
  added: string
  started: string
  completed: string
  total: string
  volumeTotal: string
  repo: string
  isPrivate: boolean
}

function draftOf(entry: WebEntry, repo: string | null): Draft {
  return {
    added: isoDayOf(entry.created_at),
    started: entry.date_started ?? '',
    completed: entry.date_completed ?? '',
    total: entry.progress_total != null ? String(entry.progress_total) : '',
    volumeTotal: entry.metadata?.volume_total != null ? String(entry.metadata.volume_total) : '',
    repo: repo ?? '',
    isPrivate: !!entry.is_private,
  }
}

/**
 * The parts of an entry you set once and rarely touch: its dates, its total,
 * who can see it, earlier times through, a refresh from the catalog, delete.
 * Fields here save together with Save; closing with changes asks first. The
 * buttons in "Finished more than once" are actions and happen at once.
 */
export default function EditDetailsDialog({ entry, hobby, totalLabel, repo: linkedRepo, onRepoChanged, onClose, onChanged, onDeleted }: {
  entry: WebEntry
  hobby: HobbyConfig | undefined
  /** What the total counts for this entry: pages, episodes, hours. */
  totalLabel: string | null
  /** The GitHub repository this entry follows, if any. */
  repo: string | null
  onRepoChanged: (repo: string | null) => void
  onClose: () => void
  onChanged: () => void
  onDeleted: () => void
}) {
  const confirm = useConfirm()
  const { error: toastError, success: toastSuccess } = useToast()
  const [initial] = useState(() => draftOf(entry, linkedRepo))
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pastFinishes, setPastFinishes] = useState<PastFinish[]>(() => pastFinishesOf(entry))
  const [earlierDate, setEarlierDate] = useState('')

  const isRecipe = !!hobby?.recipe
  const isPercent = !!hobby?.percentBased
  const isManga = entry.hobby_category === 'books' && entry.book_subtype === 'manga'
  // Going round again is for things you watch, read or play. A recipe already
  // counts how often it was made, and a build is finished once.
  const canRepeat = !isRecipe && !isPercent
  const canRefetch = searchTypeFor(entry.hobby_category) !== null
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  async function close() {
    if (dirty && !(await confirm({
      title: 'Discard your changes?',
      body: 'The dates and details you changed here have not been saved.',
      confirmLabel: 'Discard Changes',
      cancelLabel: 'Keep Editing',
      danger: true,
    }))) return
    onClose()
  }

  async function save() {
    const today = todayIso()
    if (draft.started && draft.completed && draft.completed < draft.started) {
      setError('The finish date is before the start date. Fix one of them and save again.')
      return
    }
    if ([draft.added, draft.started, draft.completed].some((d) => d && d > today)) {
      setError('Dates cannot be in the future.')
      return
    }
    const repo = draft.repo.trim() ? parseRepo(draft.repo) : null
    if (draft.repo.trim() && !repo) {
      setError('That is not a GitHub repository. Use owner/name, or paste its address from GitHub.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      // Only what changed here, so a status change saved a moment before this
      // dialog opened is never written back over with the dates it showed.
      const changed = (key: keyof Draft) => draft[key] !== initial[key]
      const patch: Partial<WebEntry> = {
        ...(changed('started') ? { date_started: draft.started || null } : {}),
        ...(changed('completed') ? { date_completed: draft.completed || null } : {}),
        ...(changed('isPrivate') ? { is_private: draft.isPrivate } : {}),
        ...(totalLabel && changed('total') ? { progress_total: draft.total ? parseFloat(draft.total) : null } : {}),
        // Only when the day actually changed, so the original time of day survives.
        ...(draft.added && changed('added') ? { created_at: dayToTimestamp(draft.added) } : {}),
      }
      if (repo !== linkedRepo) {
        await setRepoLink(entry.id, repo)
        onRepoChanged(repo)
      }
      if (isManga && changed('volumeTotal')) {
        await patchEntryMetadata(entry.id, { volume_total: draft.volumeTotal ? parseInt(draft.volumeTotal, 10) : null }, patch)
      } else {
        await updateEntry(entry.id, patch)
      }
      toastSuccess('Details saved')
      onChanged()
      onClose()
    } catch {
      setError('Could not save. Check your connection and try again.')
    }
    setBusy(false)
  }

  // Earlier finishes save as they change, like the checklist: each is a small
  // edit to the record, not part of the fields above.
  async function savePast(next: PastFinish[], extra: Partial<WebEntry> = {}) {
    const sorted = sortPast(next)
    await patchEntryMetadata(entry.id, { past_finishes: sorted }, extra)
    setPastFinishes(sorted)
    onChanged()
  }

  async function addEarlierFinish() {
    if (!earlierDate || busy) return
    if (earlierDate > todayIso()) { toastError('Dates cannot be in the future.'); return }
    setBusy(true)
    try { await savePast([...pastFinishes, { started: null, completed: earlierDate }]); setEarlierDate('') }
    catch { toastError('Could not save that finish. Try again.') }
    setBusy(false)
  }

  async function removePastFinish(index: number) {
    const target = pastFinishes[index]
    if (!(await confirm({
      title: 'Remove this finish?',
      body: `The ${target.completed ? `finish on ${formatDay(target.completed)}` : 'undated finish'} will be taken off your Shelf and out of your stats. The entry itself stays.`,
      confirmLabel: 'Remove Finish',
      danger: true,
    }))) return
    try { await savePast(pastFinishes.filter((_, i) => i !== index)) }
    catch { toastError('Could not remove that finish. Try again.') }
  }

  // Finished it again, already: the finish on record moves to the earlier
  // list and today becomes the latest.
  async function finishedAgain() {
    if (busy) return
    setBusy(true)
    try {
      await savePast([...pastFinishes, { started: entry.date_started, completed: entry.date_completed }], { date_started: null, date_completed: todayIso() })
      toastSuccess(`Logged another finish for ${entry.title}`)
      onClose()
    } catch { toastError('Could not log that finish. Try again.') }
    setBusy(false)
  }

  async function updateDetails() {
    setBusy(true)
    try {
      const patch = await refetchDetails(entry)
      if (patch) { toastSuccess('Details refreshed from the catalog'); onChanged() }
      else toastError(`No catalog match for ${entry.title}`)
    } catch {
      toastError('Could not reach the catalog. Try again.')
    }
    setBusy(false)
  }

  async function remove() {
    if (!(await confirm({
      title: `Delete “${entry.title}”?`,
      body: 'Its sessions, photos, notes and review go with it. This cannot be undone.',
      confirmLabel: 'Delete Entry',
      danger: true,
    }))) return
    try {
      await deleteEntry(entry.id)
      if (entry.status === 'backlog') await normalizeBacklogPriorities(entry.hobby_category as HobbyCategory)
      onDeleted()
    } catch {
      toastError(`Could not delete “${entry.title}”. Try again.`)
    }
  }

  return (
    <Dialog title="Edit details" onClose={close} width={560}
      footer={(
        <>
          <button type="button" className="btn btn-danger" onClick={remove}><Trash2 size={15} aria-hidden="true" /> Delete</button>
          <span className="spacer" />
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</button>
        </>
      )}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <legend className="card-title" style={{ marginBottom: 10 }}>Dates</legend>
          <div className="field-row">
            {([
              ['Added', 'added', 'ed-added'],
              ['Started', 'started', 'ed-started'],
              [isRecipe ? 'First made' : statusLabelFor(hobby, 'completed'), 'completed', 'ed-completed'],
            ] as const).map(([text, key, id]) => (
              <div key={id} className="field">
                <label className="label" htmlFor={id}>{text}</label>
                <input id={id} className="input" type="date" value={draft[key]} max={todayIso()} onChange={(e) => set(key, e.target.value)} />
              </div>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 8 }}>Changing the status fills in a blank start or finish date with today. Set them here for anything you did earlier.</p>
        </fieldset>

        {(totalLabel || isManga) && (
          <div className="field-row">
            {totalLabel && (
              <div className="field">
                <label className="label" htmlFor="ed-total">{totalLabel}</label>
                <input id="ed-total" className="input" type="number" inputMode="decimal" min={0} value={draft.total} onChange={(e) => set('total', e.target.value)} placeholder="Not set" />
              </div>
            )}
            {isManga && (
              <div className="field">
                <label className="label" htmlFor="ed-vols">Volumes in total</label>
                <input id="ed-vols" className="input" type="number" inputMode="numeric" min={0} value={draft.volumeTotal} onChange={(e) => set('volumeTotal', e.target.value)} placeholder="Not set" />
              </div>
            )}
          </div>
        )}

        {hobby?.repoLink && (
          <div className="field">
            <label className="label" htmlFor="ed-repo">GitHub repository (optional)</label>
            <input id="ed-repo" className="input" value={draft.repo} onChange={(e) => set('repo', e.target.value)}
              placeholder="owner/name" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby="ed-repo-hint" />
            <p id="ed-repo-hint" className="hint">For a coding project: each day you push commits becomes a session, with the commit messages as its note. Leave it empty for anything else.</p>
          </div>
        )}

        <div className="field">
          <span className="label">Who can see it</span>
          <button type="button" className="btn" aria-pressed={draft.isPrivate} onClick={() => set('isPrivate', !draft.isPrivate)}
            style={{ justifyContent: 'flex-start', ...(draft.isPrivate ? { '--accent': 'var(--danger)' } as React.CSSProperties : {}) }}>
            {draft.isPrivate ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            {draft.isPrivate ? 'Only you. Hidden from friends' : 'You and your friends'}
          </button>
        </div>

        {canRepeat && (entry.status === 'completed' || pastFinishes.length > 0) && (
          <div>
            <h3 className="card-title" style={{ marginBottom: 6 }}>Finished more than once</h3>
            <p className="hint" style={{ marginBottom: 10 }}>Each time through keeps its own date on your Shelf and in Stats. The dates above are for the latest.</p>
            {pastFinishes.length > 0 && (
              <ul className="rows" style={{ marginBottom: 10 }}>
                {pastFinishes.map((f, i) => (
                  <li key={`${f.completed ?? 'undated'}-${i}`} className="row" style={{ background: 'var(--bg-base)' }}>
                    <span className="muted small" style={{ minWidth: 64 }}>{ordinal(i + 1)} time</span>
                    <span className="row-main" style={{ fontSize: 14 }}>{f.completed ? `Finished ${formatDay(f.completed)}` : 'Finished, date not recorded'}</span>
                    <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => removePastFinish(i)} aria-label={`Remove the ${ordinal(i + 1)} finish`}>
                      <X size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {entry.status === 'completed' && (
                <button type="button" className="btn btn-sm" onClick={finishedAgain} disabled={busy}>
                  <RotateCcw size={14} aria-hidden="true" /> Finished It Again Today
                </button>
              )}
              <input type="date" className="input input-sm" aria-label="Date of an earlier finish" max={todayIso()} value={earlierDate}
                onChange={(e) => setEarlierDate(e.target.value)} style={{ width: 'auto' }} />
              <button type="button" className="btn btn-sm" onClick={addEarlierFinish} disabled={!earlierDate || busy}>Add Earlier Finish</button>
            </div>
          </div>
        )}

        {canRefetch && (
          <div>
            <button type="button" className="btn btn-sm" onClick={updateDetails} disabled={busy}>
              <RefreshCw size={14} aria-hidden="true" /> Refresh From the Catalog
            </button>
            <p className="hint" style={{ marginTop: 6 }}>Looks the title up again for a missing cover, length and details.</p>
          </div>
        )}

        {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: 'var(--danger)' }}>{error}</p>}
      </div>
    </Dialog>
  )
}
