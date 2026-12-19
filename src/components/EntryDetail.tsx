'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { ArrowLeft, Clock, Pencil, RotateCcw } from 'lucide-react'
import { HOBBY_MAP, BOOK_SUBTYPE_MAP, STATUS_COLORS, statusesFor, statusLabelFor, type HobbyConfig, type BookSubtypeConfig } from '@/lib/hobbies'
import { readRecipe, recipeMetadata, type RecipeData } from '@/lib/recipe'
import { updateEntry, patchEntryMetadata, type WebEntry } from '@/lib/entries'
import { getSessionsByEntry, deleteSession, getPhotosByEntry, getCommunityStats, normalizeBacklogPriorities, type Photo, type CommunityStats } from '@/lib/db'
import { computeTVProgress } from '@/lib/search'
import { formatDay, todayIso, isoDayOf } from '@/lib/format'
import { pastFinishesOf, sortPast } from '@/lib/finishes'
import { logsByPosition, positionLabel } from '@/lib/position'
import { readingPace, readingMinutes, DEFAULT_READ_SEC_PER_PAGE } from '@/lib/hours'
import { fmtDuration } from '@/lib/windows'
import { reviewOf } from '@/lib/review'
import type { HobbyCategory, Session } from '@/types/database'
import RecipeView from './RecipeView'
import RecipeFields from './RecipeFields'
import PhotoGallery from './PhotoGallery'
import ProjectChecklist, { type ChecklistItem } from './ProjectChecklist'
import EntryLists from './EntryLists'
import { useToast } from './Toast'
import { useConfirm } from './ConfirmDialog'
import { accentVar } from './ui/accent'
import { useAutosave, SaveIndicator, NumberField, type SaveState } from './entry/fields'
import { LogPanel, SessionHistory, type LogResult } from './entry/SessionLog'
import EditDetailsDialog from './entry/EditDetailsDialog'
import { CoverArt, EntryFacts, Community } from './entry/CoverPanel'

const numOrNull = (v: unknown): number | null => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v))
const checklistOf = (e: WebEntry): ChecklistItem[] => (Array.isArray(e.metadata?.checklist) ? (e.metadata!.checklist as ChecklistItem[]) : [])
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()

/** What the entry's total is called in Edit details, or null where there is no total to set. */
function totalLabelFor(entry: WebEntry, hobby: HobbyConfig | undefined, subtype: BookSubtypeConfig | null): string | null {
  if (!hobby || hobby.recipe || hobby.percentBased) return null
  if (entry.hobby_category === 'games') return 'Total hours (time to beat)'
  if (entry.hobby_category === 'movies') return 'Runtime in minutes'
  if (entry.hobby_category === 'tv') return 'Episodes in total'
  if (subtype?.id === 'audiobook') return 'Length in minutes'
  if (subtype) return `${subtype.progressLabel}s in total`
  return `Total (${hobby.progressUnit})`
}

export default function EntryDetail({ entry, onBack, onChanged }: {
  entry: WebEntry
  onBack: () => void
  onChanged: () => void
}) {
  const hobby = HOBBY_MAP[entry.hobby_category as HobbyCategory]
  const accent = hobby?.accent ?? '#a577f2'
  const { error: toastError, success: toastSuccess } = useToast()
  const confirm = useConfirm()

  const subtype = entry.hobby_category === 'books' && entry.book_subtype ? BOOK_SUBTYPE_MAP[entry.book_subtype as keyof typeof BOOK_SUBTYPE_MAP] ?? null : null
  const isRecipe = !!hobby?.recipe
  const isPercent = !!hobby?.percentBased
  const isGame = entry.hobby_category === 'games'
  const isTV = entry.hobby_category === 'tv'
  const isManga = subtype?.id === 'manga'
  const tmdbId = entry.external_source === 'tmdb' ? entry.external_id : null
  const progUnit = subtype?.progressUnit ?? hobby?.progressUnit ?? ''
  const canRepeat = !isRecipe && !isPercent

  // What the summary edits in place. Each saves the moment it changes, and all
  // of them follow the stored entry whenever it reloads.
  const [status, setStatus] = useState(entry.status)
  const [progress, setProgress] = useState(entry.progress_current ?? 0)
  const [rating, setRating] = useState<number | null>(entry.rating)
  const [season, setSeason] = useState<number | null>(entry.current_season)
  const [episode, setEpisode] = useState<number | null>(entry.current_episode)
  const [volume, setVolume] = useState<number | null>(numOrNull(entry.metadata?.volume_current))
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() => checklistOf(entry))
  const [coverUrl, setCoverUrl] = useState(entry.cover_url ?? '')
  const [recipe, setRecipe] = useState<RecipeData>(() => readRecipe(entry.metadata))
  const [syncedAt, setSyncedAt] = useState(entry.updated_at)
  if (entry.updated_at !== syncedAt) {
    setSyncedAt(entry.updated_at)
    setStatus(entry.status); setProgress(entry.progress_current ?? 0); setRating(entry.rating)
    setSeason(entry.current_season); setEpisode(entry.current_episode); setVolume(numOrNull(entry.metadata?.volume_current))
    setChecklist(checklistOf(entry)); setCoverUrl(entry.cover_url ?? ''); setRecipe(readRecipe(entry.metadata))
  }
  const [saveState, setSaveState] = useState<SaveState>('idle')
  // A finish date this page filled in, so stepping back off Completed clears it.
  const finishedHere = useRef(false)
  const filledByFinish = useRef<{ from: number; to: number } | null>(null)

  // Notes and review are typed, so they are this page's own and save as you go.
  const [notes, setNotes] = useState(entry.notes ?? '')
  const [review, setReview] = useState(() => reviewOf(entry))
  const [writingReview, setWritingReview] = useState(false)
  const saveNotes = useCallback((v: string) => updateEntry(entry.id, { notes: v.trim() || null }), [entry.id])
  const saveReview = useCallback(async (v: string) => { await patchEntryMetadata(entry.id, { review: v.trim() || null }) }, [entry.id])
  const notesSave = useAutosave(notes, saveNotes)
  const reviewSave = useAutosave(review, saveReview)

  const [recipeDraft, setRecipeDraft] = useState<RecipeData | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [community, setCommunity] = useState<CommunityStats | null>(null)

  useEffect(() => {
    if (entry.external_source && entry.external_id) {
      getCommunityStats(entry.external_source, entry.external_id).then(setCommunity).catch(() => {})
    }
  }, [entry.external_source, entry.external_id])

  const loadExtras = useCallback(() => {
    getSessionsByEntry(entry.id).then(setSessions).catch(() => {})
    getPhotosByEntry(entry.id).then(setPhotos).catch(() => {})
  }, [entry.id])
  useEffect(() => { loadExtras() }, [loadExtras])

  // Movies and audiobooks measure both sides in minutes, books in pages, TV in
  // episodes: current and total are always the same unit, so the bar is just
  // their ratio. A missing total leaves the bar off rather than inventing 100.
  const effectiveTotal = entry.progress_total || (isGame && entry.metadata?.time_to_beat ? Number(entry.metadata.time_to_beat) : null)
  const pct = isPercent ? Math.min(100, progress) : effectiveTotal ? Math.min(100, Math.round((progress / effectiveTotal) * 100)) : null
  const isCompleted = status === 'completed'
  // Print books: how long the rest takes at the reader's pace (Settings).
  const readEstimate = (() => {
    if (entry.hobby_category !== 'books' || (subtype && subtype.id !== 'book') || isCompleted || !entry.progress_total) return null
    const left = Math.max(0, entry.progress_total - progress)
    if (!left) return null
    const perHour = Math.round((3600 / readingPace()) * 10) / 10
    return `About ${fmtDuration(readingMinutes(left))} of reading left, at ${perHour} pages an hour.`
  })()
  // The newest session that says something: the reminder of where this stands.
  const leftOff = status === 'in_progress' ? sessions.find((s) => s.notes && s.notes.trim()) ?? null : null
  const pastCount = pastFinishesOf(entry).length

  async function persist(patch: Partial<WebEntry>, revert: () => void, failure: string, after?: () => Promise<void>) {
    setSaveState('saving')
    try {
      await updateEntry(entry.id, patch)
      if (after) await after()
      setSaveState('saved')
      onChanged()
    } catch {
      revert()
      setSaveState('error')
      toastError(failure)
    }
  }

  async function changeStatus(next: string) {
    if (next === status) return
    const before = { status, progress }
    const today = todayIso()
    const patch: Partial<WebEntry> = { status: next }
    // A blank start or finish date fills in with today when the status implies it.
    if (next === 'in_progress' && !entry.date_started) patch.date_started = today
    if (next === 'completed' && !entry.date_completed) { patch.date_completed = today; finishedHere.current = true }
    else if (status === 'completed' && finishedHere.current) { patch.date_completed = null; finishedHere.current = false }
    // Stepping off Completed puts back the progress that finishing filled in, unless it changed since.
    const fill = filledByFinish.current
    filledByFinish.current = null
    const base = status === 'completed' && fill && fill.to === progress ? fill.from : progress
    let nextProgress = base
    if (isPercent) {
      // The checklist sets the percentage when there is one; otherwise the status does.
      const done = checklist.filter((i) => i.done).length
      nextProgress = checklist.length ? Math.round((done / checklist.length) * 100) : next === 'completed' ? 100 : next === 'backlog' ? 0 : base
      patch.progress_total = 100
    } else if (next === 'completed' && !isGame && entry.progress_total != null && base < entry.progress_total) {
      // Finishing fills the bar, but never for games: their hours are what you played.
      nextProgress = entry.progress_total
    }
    // A recipe marked Made has been made at least once, logged or not.
    if (isRecipe && next === 'completed' && nextProgress < 1) nextProgress = 1
    if (next === 'completed' && nextProgress !== progress) filledByFinish.current = { from: progress, to: nextProgress }
    if (nextProgress !== progress) patch.progress_current = nextProgress
    setStatus(next); setProgress(nextProgress)
    // Ranks only move when something joins or leaves the backlog.
    const ranksMove = before.status === 'backlog' || next === 'backlog'
    await persist(patch, () => { setStatus(before.status); setProgress(before.progress); filledByFinish.current = fill }, 'Could not change the status. Try again.',
      ranksMove ? () => normalizeBacklogPriorities(entry.hobby_category as HobbyCategory) : undefined)
  }

  async function changeProgress(v: number | null) {
    const before = progress
    setProgress(v ?? 0)
    await persist({ progress_current: v ?? 0 }, () => setProgress(before), 'Could not save your progress. Try again.')
  }

  // With a TMDB id, a season and episode work out how many episodes are watched.
  async function changeEpisode(nextSeason: number | null, nextEpisode: number | null) {
    const before = { season, episode, progress }
    setSeason(nextSeason); setEpisode(nextEpisode)
    const watched = tmdbId && nextSeason && nextEpisode ? await computeTVProgress(tmdbId, nextSeason, nextEpisode) : null
    if (watched != null) setProgress(watched)
    await persist({ current_season: nextSeason, current_episode: nextEpisode, ...(watched != null ? { progress_current: watched } : {}) },
      () => { setSeason(before.season); setEpisode(before.episode); setProgress(before.progress) }, 'Could not save where you are. Try again.')
  }

  async function changeVolume(v: number | null) {
    const before = volume
    setVolume(v)
    setSaveState('saving')
    try { await patchEntryMetadata(entry.id, { volume_current: v }); setSaveState('saved'); onChanged() }
    catch { setVolume(before); setSaveState('error'); toastError('Could not save the volume. Try again.') }
  }

  async function changeRating(v: number | null) {
    const before = rating
    setRating(v)
    await persist({ rating: v }, () => setRating(before), 'Could not save your rating. Try again.')
  }

  // Checklist changes drive the project's % and status, and save immediately.
  async function persistChecklist(items: ChecklistItem[]) {
    setChecklist(items)
    const total = items.length, done = items.filter((i) => i.done).length
    const nextPct = total ? Math.round((done / total) * 100) : (status === 'completed' ? 100 : 0)
    const nextStatus = total > 0 ? (done === total ? 'completed' : done > 0 ? 'in_progress' : 'backlog') : status
    setStatus(nextStatus); setProgress(nextPct)
    const today = todayIso()
    setSaveState('saving')
    try {
      await patchEntryMetadata(entry.id, { checklist: items }, {
        progress_current: nextPct, progress_total: 100, status: nextStatus,
        date_completed: nextStatus === 'completed' && !entry.date_completed ? today : entry.date_completed,
        date_started: nextStatus === 'in_progress' && !entry.date_started ? today : entry.date_started,
      })
      if (nextStatus !== entry.status) await normalizeBacklogPriorities(entry.hobby_category as HobbyCategory)
      setSaveState('saved')
      onChanged()
    } catch {
      setSaveState('error')
      toastError('Could not save your checklist change. Try again.')
    }
  }

  // Going through it again from the start: the finish on record is kept, and
  // the entry goes back to In Progress with its progress cleared. Games keep
  // their hours, which only ever add up.
  async function startAgain() {
    const today = todayIso()
    try {
      await patchEntryMetadata(entry.id, { past_finishes: sortPast([...pastFinishesOf(entry), { started: entry.date_started, completed: entry.date_completed }]) }, {
        status: 'in_progress', date_started: today, date_completed: null,
        ...(isGame ? {} : { progress_current: 0, current_season: null, current_episode: null }),
      })
      toastSuccess(`${entry.title} is back in progress. Your earlier finish is kept.`)
      onChanged()
    } catch { toastError('Could not start it again. Try again.') }
  }

  // The one-tap path off the wishlist: you have it now, so it joins the backlog
  // at the bottom of the ranking.
  async function moveToBacklog() {
    const before = status
    setStatus('backlog')
    await persist({ status: 'backlog' }, () => setStatus(before), 'Could not move it to your backlog. Try again.',
      () => normalizeBacklogPriorities(entry.hobby_category as HobbyCategory))
  }

  async function saveRecipe() {
    if (!recipeDraft) return
    try {
      await patchEntryMetadata(entry.id, recipeMetadata(recipeDraft))
      setRecipe(recipeDraft); setRecipeDraft(null); onChanged()
    } catch {
      toastError('Could not save the recipe. Try again.')
    }
  }

  // Removing a log leaves the entry's progress where it is: the session is a
  // record of a sitting, and the total may have been corrected by hand since.
  async function removeSession(s: Session) {
    if (!(await confirm({
      title: 'Delete this session?',
      body: `The log from ${formatDay(s.date)} will be removed. Your progress total stays as it is.`,
      confirmLabel: 'Delete Session',
      danger: true,
    }))) return
    try { await deleteSession(s.id); loadExtras() }
    catch { toastError('Could not delete that session. Try again.') }
  }

  function logged(result: LogResult) {
    if (result.progress != null) setProgress(result.progress)
    if (result.status) setStatus(result.status)
    setLogOpen(false)
    loadExtras()
    onChanged()
  }

  const kind = (subtype?.label ?? hobby?.label) || 'Entry'
  const year = numOrNull(entry.metadata?.release_year) ?? numOrNull(entry.metadata?.year)
  const notesHint = isRecipe
    ? 'Friends see these as your notes for next time.'
    : isCompleted && !review.trim()
      ? 'Friends see your notes as your review until you write one below.'
      : 'Only you can see your notes.'

  function progressControl() {
    if (isRecipe) {
      return <span style={{ fontSize: 15, color: 'var(--text-hi)' }}>{progress > 0 ? `Made ${progress}x` : 'Not made yet'}</span>
    }
    if (isPercent) {
      return (
        <>
          <span className="num" style={{ fontSize: 15, color: 'var(--text-hi)' }}>{pct ?? 0}%</span>
          <span className="bar"><span style={{ width: `${pct ?? 0}%` }} /></span>
          <span className="muted small" style={{ flexBasis: '100%' }}>{checklist.length ? 'Ticking off the checklist below moves this.' : 'Add a checklist below to track how far along it is.'}</span>
        </>
      )
    }
    const bar = pct != null && (
      <>
        <span className="bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
        <span className="num muted" style={{ fontSize: 13 }}>{pct}%</span>
      </>
    )
    if (isTV && tmdbId) {
      return (
        <>
          <label className="muted small" htmlFor="ed-season">Season</label>
          <NumberField id="ed-season" label="Season" min={1} width={68} placeholder="1" value={season} onCommit={(v) => changeEpisode(v, episode)} />
          <label className="muted small" htmlFor="ed-episode">Episode</label>
          <NumberField id="ed-episode" label="Episode" min={1} width={68} placeholder="1" value={episode} onCommit={(v) => changeEpisode(season, v)} />
          <span className="muted small">{progress}{effectiveTotal ? ` of ${effectiveTotal}` : ''} episodes</span>
          {bar}
        </>
      )
    }
    const label = isTV ? 'Episodes watched' : logsByPosition(entry) ? positionLabel(entry) : sentence(subtype?.progressLabel ?? hobby?.progressLabel ?? 'Progress')
    return (
      <>
        <NumberField id="ed-progress" label={label} step={isGame ? 0.5 : 1} value={progress} onCommit={changeProgress} />
        <span className="muted small">{effectiveTotal ? `of ${effectiveTotal} ${progUnit}` : progUnit}</span>
        {bar}
        {isManga && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexBasis: '100%' }}>
            <label className="muted small" htmlFor="ed-volume">Volume</label>
            <NumberField id="ed-volume" label="Volume" width={68} value={volume} onCommit={changeVolume} />
            {entry.metadata?.volume_total != null && <span className="muted small">of {String(entry.metadata.volume_total)}</span>}
          </span>
        )}
      </>
    )
  }

  const progressName = isRecipe ? 'Cooked' : isPercent ? 'Done' : isTV ? 'Watched' : logsByPosition(entry) ? 'Reading' : 'Progress'

  return (
    <div className="page medium" style={accentVar(accent)}>
      <button type="button" className="link-btn" onClick={onBack} style={{ marginBottom: 20 }}>
        <ArrowLeft size={16} aria-hidden="true" /> {hobby?.pluralLabel ?? 'Back'}
      </button>

      <div className="entry-layout">
        <aside className="entry-side" aria-label="Cover and details">
          <CoverArt entry={entry} coverUrl={coverUrl} onCoverChanged={(url) => { setCoverUrl(url); onChanged() }} />
          <EntryFacts entry={entry} />
          <Community stats={community} hobby={hobby} rating={rating} />
        </aside>

        <div className="entry-main">
          <header className="entry-head">
            {coverUrl && (
              <div className="entry-thumb tile-frame chamfer" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverUrl} alt="" />
              </div>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="tag">{kind}</span>
                {entry.is_private && <span className="tag" style={accentVar('#8691a1')}>Private</span>}
              </div>
              <h1 className="entry-title">{entry.title}</h1>
              <p className="entry-meta">
                {year && <span>{year}</span>}
                <span>Added {formatDay(isoDayOf(entry.created_at))}</span>
                {entry.date_started && <span>Started {formatDay(entry.date_started)}</span>}
                {entry.date_completed && <span>{isRecipe ? 'First made' : 'Finished'} {formatDay(entry.date_completed)}</span>}
                {pastCount > 0 && (
                  <span className="ink">
                    {entry.status === 'completed' ? `Finished ${pastCount + 1} times` : `Finished ${pastCount === 1 ? 'once' : `${pastCount} times`} before`}
                  </span>
                )}
              </p>
              <EntryLists entryId={entry.id} accent={accent} />
            </div>
          </header>

          <section className="card controls" aria-label="Status and progress">
            <div className="control">
              <span className="label" id="ed-status-label">Status</span>
              <div className="control-body">
                <div className="chips" role="group" aria-labelledby="ed-status-label">
                  {statusesFor(hobby).map((s) => (
                    <button key={s} type="button" className="chip" aria-pressed={status === s} onClick={() => changeStatus(s)} style={accentVar(STATUS_COLORS[s])}>
                      {statusLabelFor(hobby, s)}
                    </button>
                  ))}
                </div>
                <SaveIndicator state={saveState} />
              </div>
            </div>
            <div className="control">
              <span className="label">{progressName}</span>
              <div className="control-body">{progressControl()}</div>
            </div>
            {readEstimate && (
              <p className="hint" style={{ margin: '-6px 0 0' }}>
                {readEstimate}
                {readingPace() === DEFAULT_READ_SEC_PER_PAGE && <> Time a page in <Link href="/settings" className="ink">Settings</Link> to use your own pace.</>}
              </p>
            )}
            {!hobby?.hideRating && (
              <div className="control">
                <label className="label" htmlFor="ed-rating">Rating</label>
                <div className="control-body">
                  <NumberField id="ed-rating" label="Rating out of 10" max={10} step={0.5} width={76} placeholder="None" value={rating} onCommit={changeRating} />
                  <span className="muted small">out of 10</span>
                </div>
              </div>
            )}
            <div className="entry-actions">
              <button type="button" className="btn btn-primary" onClick={() => setLogOpen((v) => !v)} aria-expanded={logOpen}>
                <Clock size={16} aria-hidden="true" /> {isRecipe ? 'Log a Cook' : 'Log Session'}
              </button>
              <button type="button" className="btn" onClick={() => setEditOpen(true)}>
                <Pencil size={15} aria-hidden="true" /> Edit Details
              </button>
              {isCompleted && canRepeat && (
                <button type="button" className="btn btn-ghost" onClick={startAgain}>
                  <RotateCcw size={15} aria-hidden="true" /> Start It Again
                </button>
              )}
            </div>
          </section>

          {logOpen && (
            <LogPanel entry={entry} progUnit={progUnit} progressCurrent={progress} effectiveTotal={effectiveTotal} status={status}
              isRecipe={isRecipe} onClose={() => setLogOpen(false)} onLogged={logged} />
          )}

          {status === 'wishlist' && (
            <section className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <h2 className="card-title">On your wishlist</h2>
                <p className="hint" style={{ marginTop: 2 }}>Wishlist items stay out of your backlog ranking and What Next until you have them.</p>
              </div>
              <button type="button" className="btn" onClick={moveToBacklog}>I Have It: Move to Backlog</button>
            </section>
          )}

          {/* Where this stands, in your own words: the last thing you wrote
              when you logged a session on it. */}
          {leftOff && (
            <section className="card" aria-label="Where you left off" style={{ padding: '14px 18px' }}>
              <p className="label" style={{ margin: '0 0 4px' }}>Where you left off, {formatDay(leftOff.date)}</p>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: 'var(--text-hi)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{leftOff.notes}</p>
            </section>
          )}

          <section className="card" aria-labelledby="notes-title">
            <div className="card-head">
              <h2 id="notes-title" className="card-title">{isRecipe ? 'Notes for next time' : 'Notes'}</h2>
              <SaveIndicator state={notesSave.state} onRetry={notesSave.flush} />
            </div>
            <textarea className="textarea" aria-labelledby="notes-title" aria-describedby="notes-hint" rows={4} spellCheck autoCapitalize="sentences"
              value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={notesSave.flush}
              placeholder={isRecipe ? 'Less salt, longer rest, double the sauce' : 'Jot anything down. It saves as you type.'} />
            <p id="notes-hint" className="hint" style={{ marginTop: 8 }}>{notesHint}</p>
          </section>

          {isCompleted && !isRecipe && (
            <section className="card" aria-labelledby="review-title">
              <div className="card-head">
                <h2 id="review-title" className="card-title">Your review</h2>
                {(writingReview || review) && <SaveIndicator state={reviewSave.state} onRetry={reviewSave.flush} />}
              </div>
              {writingReview || review ? (
                <>
                  <textarea className="textarea" aria-labelledby="review-title" rows={5} spellCheck autoCapitalize="sentences" autoFocus={!review}
                    value={review} onChange={(e) => setReview(e.target.value)} onBlur={reviewSave.flush} placeholder="How was it?" />
                  <p className="hint" style={{ marginTop: 8 }}>Friends can see your review. Your notes stay separate.</p>
                </>
              ) : (
                <>
                  <p className="hint" style={{ marginBottom: 12 }}>Write what you thought of it, or start from your notes. Your notes stay as they are either way.</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn" disabled={!notes.trim()} onClick={() => { setReview(notes); setWritingReview(true) }}>Use My Notes</button>
                    <button type="button" className="btn" onClick={() => setWritingReview(true)}>Write a Separate Review</button>
                  </div>
                  {!notes.trim() && <p className="hint" style={{ marginTop: 8 }}>Use My Notes needs something in your notes first.</p>}
                </>
              )}
            </section>
          )}

          {isPercent && (
            <section className="card" aria-label="Checklist">
              <ProjectChecklist items={checklist} accent={accent} onChange={persistChecklist} />
            </section>
          )}

          {/* The recipe itself: read view, with an edit mode of its own. */}
          {isRecipe && (
            <section className="card" aria-labelledby="recipe-title">
              <div className="card-head">
                <h2 id="recipe-title" className="card-title">Recipe</h2>
                {recipeDraft ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-sm" onClick={() => setRecipeDraft(null)}>Cancel</button>
                    <button type="button" className="btn btn-sm btn-primary" onClick={saveRecipe}>Save Recipe</button>
                  </div>
                ) : (
                  <button type="button" className="btn btn-sm" onClick={() => setRecipeDraft(recipe)}><Pencil size={14} aria-hidden="true" /> Edit</button>
                )}
              </div>
              {recipeDraft ? <RecipeFields value={recipeDraft} onChange={setRecipeDraft} accent={accent} /> : <RecipeView recipe={recipe} accent={accent} />}
            </section>
          )}

          <SessionHistory sessions={sessions} isRecipe={isRecipe} onDelete={removeSession} />

          {/* Photos only for creative/manual hobbies (Projects, Art, Cooking) */}
          {hobby?.manualOnly && <PhotoGallery entryId={entry.id} accent={accent} photos={photos} onPhotosChange={setPhotos} />}
        </div>
      </div>

      {editOpen && (
        <EditDetailsDialog entry={entry} hobby={hobby} totalLabel={totalLabelFor(entry, hobby, subtype)}
          onClose={() => setEditOpen(false)} onChanged={onChanged} onDeleted={onBack} />
      )}
    </div>
  )
}
