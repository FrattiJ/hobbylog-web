'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { ArrowLeft, Clock, Pencil, RotateCcw } from 'lucide-react'
import { HOBBY_MAP, BOOK_SUBTYPE_MAP, STATUS_COLORS, statusesFor, statusLabelFor, type HobbyConfig, type BookSubtypeConfig } from '@/lib/hobbies'
import { readRecipe, recipeMetadata, type RecipeData } from '@/lib/recipe'
import { updateEntry, patchEntryMetadata, type WebEntry } from '@/lib/entries'
import { getSessionsByEntry, deleteSession, getPhotosByEntry, getCommunityStats, normalizeBacklogPriorities, ENTRIES_CHANGED_EVENT, type Photo, type CommunityStats } from '@/lib/db'
import { computeTVProgress } from '@/lib/search'
import { formatDay, todayIso, isoDayOf } from '@/lib/format'
import { pastFinishesOf, sortPast } from '@/lib/finishes'
import { logsByPosition, positionLabel } from '@/lib/position'
import { readingPace, readingMinutes, DEFAULT_READ_SEC_PER_PAGE } from '@/lib/hours'
import { fmtDuration } from '@/lib/windows'
import { reviewOf } from '@/lib/review'
import { totalOf, unitOf, datesFor, movesRanks, checklistStanding, planStatus, type FinishFill } from '@/lib/progress'
import type { HobbyCategory, Session } from '@/types/database'
import RecipeView from './RecipeView'
import RecipeFields from './RecipeFields'
import PhotoGallery from './PhotoGallery'
import ProjectChecklist, { type ChecklistItem } from './ProjectChecklist'
import EntryLists from './EntryLists'
import { useToast } from './Toast'
import { useConfirm } from './ConfirmDialog'
import { useQuickActions } from './QuickActions'
import { accentVar } from './ui/accent'
import { useAutosave, SaveIndicator, NumberField, type SaveState } from './entry/fields'
import { SessionHistory } from './entry/SessionHistory'
import EditDetailsDialog from './entry/EditDetailsDialog'
import { GithubCard } from './entry/GithubCard'
import { getRepoLink } from '@/lib/github/hook'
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

// What the summary edits in place. Each control saves the moment it changes,
// and all of them follow the stored entry whenever it reloads.
interface Summary {
  status: string
  progress: number
  rating: number | null
  season: number | null
  episode: number | null
  volume: number | null
  checklist: ChecklistItem[]
  coverUrl: string
  recipe: RecipeData
  syncedAt: string
}

const summaryOf = (e: WebEntry): Summary => ({
  status: e.status, progress: e.progress_current ?? 0, rating: e.rating,
  season: e.current_season, episode: e.current_episode, volume: numOrNull(e.metadata?.volume_current),
  checklist: checklistOf(e), coverUrl: e.cover_url ?? '', recipe: readRecipe(e.metadata), syncedAt: e.updated_at,
})

export default function EntryDetail({ entry, onBack, onChanged }: {
  entry: WebEntry
  onBack: () => void
  onChanged: () => void
}) {
  const hobby = HOBBY_MAP[entry.hobby_category as HobbyCategory]
  const accent = hobby?.accent ?? '#a577f2'
  const { error: toastError, success: toastSuccess } = useToast()
  const confirm = useConfirm()
  const { openLog } = useQuickActions()

  const subtype = entry.hobby_category === 'books' && entry.book_subtype ? BOOK_SUBTYPE_MAP[entry.book_subtype as keyof typeof BOOK_SUBTYPE_MAP] ?? null : null
  const isRecipe = !!hobby?.recipe
  const isPercent = !!hobby?.percentBased
  const isGame = entry.hobby_category === 'games'
  const isTV = entry.hobby_category === 'tv'
  const isManga = subtype?.id === 'manga'
  const tmdbId = entry.external_source === 'tmdb' ? entry.external_id : null
  const progUnit = unitOf(entry)
  const canRepeat = !isRecipe && !isPercent

  const [shown, setShown] = useState(() => summaryOf(entry))
  if (shown.syncedAt !== entry.updated_at) setShown(summaryOf(entry))
  const { status, progress, rating, season, episode, volume, checklist, coverUrl, recipe } = shown
  const show = (change: Partial<Summary>) => setShown((s) => ({ ...s, ...change }))
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const finishFill = useRef<FinishFill | null>(null)

  // Notes and review are typed, so they are this page's own and save as you go.
  const [notes, setNotes] = useState(entry.notes ?? '')
  const [review, setReview] = useState(() => reviewOf(entry))
  const [writingReview, setWritingReview] = useState(() => reviewOf(entry) !== '')
  const saveNotes = useCallback((v: string) => updateEntry(entry.id, { notes: v.trim() || null }), [entry.id])
  const saveReview = useCallback(async (v: string) => { await patchEntryMetadata(entry.id, { review: v.trim() || null }) }, [entry.id])
  const notesSave = useAutosave(notes, saveNotes)
  const reviewSave = useAutosave(review, saveReview)

  const [recipeDraft, setRecipeDraft] = useState<RecipeData | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [repo, setRepo] = useState<string | null>(null)
  useEffect(() => {
    if (hobby?.repoLink) getRepoLink(entry.id).then(setRepo).catch(() => {})
  }, [entry.id, hobby?.repoLink])
  const [sessions, setSessions] = useState<Session[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [community, setCommunity] = useState<CommunityStats | null>(null)

  useEffect(() => {
    if (entry.external_source && entry.external_id) {
      getCommunityStats(entry.external_source, entry.external_id).then(setCommunity).catch(() => {})
    }
  }, [entry.external_source, entry.external_id])

  // Sessions come and go from the Log dialog too, which says so with this event.
  const loadExtras = useCallback(() => {
    getSessionsByEntry(entry.id).then(setSessions).catch(() => {})
    getPhotosByEntry(entry.id).then(setPhotos).catch(() => {})
  }, [entry.id])
  useEffect(() => {
    loadExtras()
    window.addEventListener(ENTRIES_CHANGED_EVENT, loadExtras)
    return () => window.removeEventListener(ENTRIES_CHANGED_EVENT, loadExtras)
  }, [loadExtras])

  // Movies and audiobooks measure both sides in minutes, books in pages, TV in
  // episodes: current and total are always the same unit, so the bar is just
  // their ratio. A missing total leaves the bar off rather than inventing 100.
  const total = totalOf(entry)
  const pct = isPercent ? Math.min(100, progress) : total ? Math.min(100, Math.round((progress / total) * 100)) : null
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

  // Every control on the summary saves the same way: show the change at once,
  // write it, and put the old values back if the write fails.
  async function persist(change: Partial<Summary>, save: () => Promise<unknown>, failure: string): Promise<boolean> {
    const before = Object.fromEntries(Object.keys(change).map((k) => [k, shown[k as keyof Summary]])) as Partial<Summary>
    show(change)
    setSaveState('saving')
    try {
      await save()
      setSaveState('saved')
      onChanged()
      return true
    } catch {
      show(before)
      setSaveState('error')
      toastError(failure)
      return false
    }
  }

  async function changeStatus(next: string) {
    if (next === status) return
    const fill = finishFill.current
    const plan = planStatus(entry, { status, progress, checklist }, next, fill)
    finishFill.current = plan.fill
    const saved = await persist({ status: next, progress: plan.progress }, async () => {
      await updateEntry(entry.id, plan.patch)
      if (movesRanks(status, next)) await normalizeBacklogPriorities(entry.hobby_category as HobbyCategory)
    }, 'Could not change the status. Try again.')
    if (!saved) finishFill.current = fill
  }

  async function changeProgress(v: number | null) {
    if (v == null) return
    await persist({ progress: v }, () => updateEntry(entry.id, { progress_current: v }), 'Could not save your progress. Try again.')
  }

  const changeRating = (v: number | null) =>
    persist({ rating: v }, () => updateEntry(entry.id, { rating: v }), 'Could not save your rating. Try again.')

  const changeVolume = (v: number | null) =>
    persist({ volume: v }, () => patchEntryMetadata(entry.id, { volume_current: v }), 'Could not save the volume. Try again.')

  // With a TMDB id, a season and episode work out how many episodes are watched.
  async function changeEpisode(nextSeason: number | null, nextEpisode: number | null) {
    show({ season: nextSeason, episode: nextEpisode })
    const watched = tmdbId && nextSeason && nextEpisode ? await computeTVProgress(tmdbId, nextSeason, nextEpisode) : null
    const counted = watched != null ? { progress_current: watched } : {}
    await persist({ season: nextSeason, episode: nextEpisode, ...(watched != null ? { progress: watched } : {}) },
      () => updateEntry(entry.id, { current_season: nextSeason, current_episode: nextEpisode, ...counted }), 'Could not save where you are. Try again.')
  }

  // Ticking the checklist moves the project's percentage and status, and saves at once.
  async function persistChecklist(items: ChecklistItem[]) {
    const standing = checklistStanding(items)
    const nextStatus = standing?.status ?? status
    const nextPct = standing?.pct ?? (status === 'completed' ? 100 : 0)
    await persist({ checklist: items, status: nextStatus, progress: nextPct }, async () => {
      await patchEntryMetadata(entry.id, { checklist: items }, { progress_current: nextPct, progress_total: 100, status: nextStatus, ...datesFor(nextStatus, entry) })
      if (movesRanks(status, nextStatus)) await normalizeBacklogPriorities(entry.hobby_category as HobbyCategory)
    }, 'Could not save your checklist change. Try again.')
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

  async function saveRecipe() {
    if (!recipeDraft) return
    try {
      await patchEntryMetadata(entry.id, recipeMetadata(recipeDraft))
      show({ recipe: recipeDraft }); setRecipeDraft(null); onChanged()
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
    try { await deleteSession(s.id) }
    catch { toastError('Could not delete that session. Try again.') }
  }

  const kind = (subtype?.label ?? hobby?.label) || 'Entry'
  const year = numOrNull(entry.metadata?.release_year) ?? numOrNull(entry.metadata?.year)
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
          <span className="muted small">{progress}{total ? ` of ${total}` : ''} episodes</span>
          {bar}
        </>
      )
    }
    const label = isTV ? 'Episodes watched' : logsByPosition(entry) ? positionLabel(entry) : sentence(subtype?.progressLabel ?? hobby?.progressLabel ?? 'Progress')
    return (
      <>
        <NumberField id="ed-progress" label={label} step={isGame ? 0.5 : 1} value={progress} onCommit={changeProgress} />
        <span className="muted small">{total ? `of ${total} ${progUnit}` : progUnit}</span>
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
          <CoverArt entry={entry} coverUrl={coverUrl} onCoverChanged={(url) => { show({ coverUrl: url }); onChanged() }} />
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
                {readingPace() === DEFAULT_READ_SEC_PER_PAGE && <> Time a page in <Link href="/settings?s=time" className="ink">Settings</Link> to use your own pace.</>}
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
              <button type="button" className="btn btn-primary" onClick={() => openLog(entry.id)} aria-haspopup="dialog">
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

          {status === 'wishlist' && (
            <section className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <h2 className="card-title">On your wishlist</h2>
                <p className="hint" style={{ marginTop: 2 }}>Wishlist items stay out of your backlog ranking and What Next until you have them.</p>
              </div>
              <button type="button" className="btn" onClick={() => changeStatus('backlog')}>I Have It: Move to Backlog</button>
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
            <p id="notes-hint" className="hint" style={{ marginTop: 8 }}>Only you can see your notes.</p>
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

          {repo && <GithubCard entryId={entry.id} repo={repo} />}

          <SessionHistory sessions={sessions} isRecipe={isRecipe} onDelete={removeSession} />

          {/* Photos only for creative/manual hobbies (Projects, Art, Cooking) */}
          {hobby?.manualOnly && <PhotoGallery entryId={entry.id} accent={accent} photos={photos} onPhotosChange={setPhotos} />}
        </div>
      </div>

      {editOpen && (
        <EditDetailsDialog entry={entry} hobby={hobby} totalLabel={totalLabelFor(entry, hobby, subtype)} repo={repo} onRepoChanged={setRepo}
          onClose={() => setEditOpen(false)} onChanged={onChanged} onDeleted={onBack} />
      )}
    </div>
  )
}
