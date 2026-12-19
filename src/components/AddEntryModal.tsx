'use client'

import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, Upload, Eye, EyeOff, Search } from 'lucide-react'
import { HOBBY_MAP, BOOK_SUBTYPES, BOOK_SUBTYPE_MAP, STATUS_COLORS, statusesFor, statusLabelFor } from '@/lib/hobbies'
import { EMPTY_RECIPE, recipeMetadata, type RecipeData } from '@/lib/recipe'
import RecipeFields from './RecipeFields'
import { insertEntry, moveEntryToRank } from '@/lib/db'
import { searchCatalog, searchTypeFor, fetchCatalogDetails, type CatalogHit } from '@/lib/search'
import { compressImage } from '@/lib/image'
import Dialog from './ui/Dialog'
import { useConfirm } from './ConfirmDialog'
import { accentVar } from './ui/accent'
import ProjectChecklist, { type ChecklistItem } from './ProjectChecklist'
import type { HobbyCategory, EntryStatus, BookSubtype } from '@/types/database'
import { todayIso } from '@/lib/format'

export default function AddEntryModal({ hobbyId, onClose, onAdded, onBack }: {
  hobbyId: HobbyCategory
  onClose: () => void
  onAdded: () => void
  onBack?: () => void
}) {
  const hobby = HOBBY_MAP[hobbyId]
  const accent = hobby.accent
  const confirm = useConfirm()

  const [bookSubtype, setBookSubtype] = useState<BookSubtype>('book')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<CatalogHit[]>([])
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState<CatalogHit | null>(null)

  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<EntryStatus>('backlog')
  const [rating, setRating] = useState('')
  const [progressTotal, setProgressTotal] = useState('')
  const [gameTTB, setGameTTB] = useState('')
  const [ttbTiers, setTtbTiers] = useState<{ hastily?: number; normally?: number; completely?: number } | null>(null)
  const [volumeCurrent, setVolumeCurrent] = useState('')
  const [volumeTotal, setVolumeTotal] = useState('')
  const [rankInput, setRankInput] = useState('')
  // Blank means today, which is right for something you are adding as it
  // happens; the fields are there for logging what happened earlier.
  const [dateStarted, setDateStarted] = useState('')
  const [dateCompleted, setDateCompleted] = useState('')
  const [checklist, setChecklist] = useState<ChecklistItem[]>([])
  const [recipe, setRecipe] = useState<RecipeData>(EMPTY_RECIPE)
  const [coverUrl, setCoverUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [isPrivate, setIsPrivate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [enriching, setEnriching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Typing a title in yourself, for something the catalog does not have.
  const [manual, setManual] = useState(false)
  const seq = useRef(0)
  // Each pick's catalog lookup answers late; one that is no longer current is dropped.
  const pickSeq = useRef(0)
  const coverFileRef = useRef<HTMLInputElement>(null)

  // Book subtype drives the search source: manga -> Jikan (series), audiobook ->
  // Audible (real runtime), others -> OpenLibrary.
  const searchType = hobbyId === 'books'
    ? (bookSubtype === 'manga' ? 'manga' : bookSubtype === 'audiobook' ? 'audiobook' : BOOK_SUBTYPE_MAP[bookSubtype].api === 'openlibrary' ? 'books' : null)
    : searchTypeFor(hobbyId)
  const totalUnit = hobbyId === 'books'
    ? (bookSubtype === 'audiobook' ? 'min' : BOOK_SUBTYPE_MAP[bookSubtype].progressUnit)
    : hobbyId === 'movies' ? 'min'
    : hobbyId === 'tv' ? 'ep'
    : hobby.progressUnit

  const isGame = hobbyId === 'games'
  const isRecipe = !!hobby.recipe
  const showTotal = !isGame && !hobby.percentBased && !isRecipe

  // Search-as-you-type
  useEffect(() => {
    if (!searchType || query.trim().length < 2 || selected) { setResults([]); setSearching(false); return }
    const s = ++seq.current
    setSearching(true)
    const t = setTimeout(async () => {
      const hits = await searchCatalog(searchType, query.trim())
      if (s === seq.current) { setResults(hits); setSearching(false) }
    }, 400)
    return () => clearTimeout(t)
  }, [query, searchType, selected])

  async function pick(hit: CatalogHit) {
    const mine = ++pickSeq.current
    setSelected(hit)
    setTitle(hit.title)
    setCoverUrl(hit.cover_url ?? '')
    setResults([])

    // Games: IGDB gives completion tiers (default to Main Story); RAWG gives one number.
    if (hobbyId === 'games') {
      const tiers = hit.metadata?.ttb as { hastily?: number; normally?: number; completely?: number } | undefined
      if (tiers) {
        setTtbTiers(tiers)
        const def = tiers.normally ?? tiers.hastily ?? tiers.completely
        if (def != null) setGameTTB(String(def))
      } else if (hit.metadata?.time_to_beat != null) {
        setTtbTiers(null)
        setGameTTB(String(hit.metadata.time_to_beat))
      }
    }
    // Manga: Jikan returns the series' total volume count.
    if (hobbyId === 'books' && bookSubtype === 'manga' && hit.metadata?.volumes != null) {
      setVolumeTotal(String(hit.metadata.volumes))
    }

    let total = hit.progress_total
    // Movies/TV: fetch per-title details (runtime, episode count) for the picked item.
    if (hobbyId === 'movies' || hobbyId === 'tv') {
      setEnriching(true)
      const d = await fetchCatalogDetails(hobbyId === 'movies' ? 'movie' : 'tv', hit.external_id)
      if (mine !== pickSeq.current) return
      setEnriching(false)
      if (d.progress_total != null) total = d.progress_total
      setSelected({ ...hit, metadata: { ...hit.metadata, ...d.metadata } })
    }

    if (total != null) {
      // Audiobooks are measured in minutes of listening. Audible answers in
      // minutes already; only a page count (OpenLibrary) needs the ~26 pg/hr
      // estimate to become one.
      const shown = hobbyId === 'books' && bookSubtype === 'audiobook' && hit.external_source !== 'audible'
        ? Math.round((total / 26) * 60)
        : total
      setProgressTotal(String(shown))
    }
  }

  async function save() {
    if (!title.trim()) { setError('Give it a title first.'); return }
    const today = todayIso()
    if (status === 'completed' && dateStarted && (dateCompleted || today) < dateStarted) { setError('The finish date is before the start date.'); return }
    setSaving(true); setError(null)
    // Percent-based projects: a checklist added here sets the initial % + status.
    let effStatus = status
    // A recipe added as already made has been made once.
    let progCurrent = isRecipe && status === 'completed' ? 1 : 0
    if (hobby.percentBased && checklist.length > 0) {
      const done = checklist.filter((i) => i.done).length
      progCurrent = Math.round((done / checklist.length) * 100)
      effStatus = done === checklist.length ? 'completed' : done > 0 ? 'in_progress' : status
    }
    try {
      const created = await insertEntry({
        hobby_category: hobbyId,
        title: title.trim(),
        status: effStatus,
        rating: rating ? parseFloat(rating) : null,
        notes: notes.trim() || null,
        progress_current: progCurrent,
        progress_total: hobbyId === 'games' || isRecipe ? null : hobby.percentBased ? 100 : (progressTotal ? parseFloat(progressTotal) : null),
        cover_url: coverUrl.trim() || null,
        external_id: selected?.external_id ?? null,
        external_source: selected?.external_source ?? null,
        metadata: {
          added_via: 'web',
          ...(selected?.metadata ?? {}),
          ...(hobbyId === 'games' && gameTTB ? { time_to_beat: parseFloat(gameTTB) } : {}),
          ...(hobbyId === 'books' && bookSubtype === 'manga' ? {
            ...(volumeCurrent ? { volume_current: parseInt(volumeCurrent) } : {}),
            ...(volumeTotal ? { volume_total: parseInt(volumeTotal) } : {}),
          } : {}),
          ...(hobby.percentBased && checklist.length > 0 ? { checklist } : {}),
          ...(isRecipe ? recipeMetadata(recipe) : {}),
        },
        book_subtype: hobbyId === 'books' ? bookSubtype : null,
        is_private: isPrivate,
        current_season: null, current_episode: null, priority: null,
        date_started: effStatus === 'in_progress' ? (dateStarted || today)
          : effStatus === 'completed' ? (dateStarted || null) : null,
        date_completed: effStatus === 'completed' ? (dateCompleted || today) : null,
      })
      // Optional backlog rank override — otherwise it stays at the bottom.
      if (status === 'backlog' && rankInput.trim()) {
        const r = parseInt(rankInput, 10)
        if (!isNaN(r) && r > 0) await moveEntryToRank(hobbyId, created.id, r)
      }
      onAdded()
      onClose()
    } catch { setError('Could not add it. Check your connection and try again.'); setSaving(false) }
  }

  // Catalog hobbies start on the search; the form opens on a pick, already
  // filled in, or on "Add it by hand". Projects, art and recipes have no
  // catalog, so they open straight on the form.
  const onSearchStep = !!searchType && !selected && !manual
  const kindLabel = hobbyId === 'books' ? BOOK_SUBTYPE_MAP[bookSubtype].label : hobby.label

  function byHand() {
    setManual(true)
    if (!title) setTitle(query.trim())
  }
  function backToSearch() {
    pickSeq.current++
    setSelected(null); setManual(false); setEnriching(false); setTitle(''); setCoverUrl('')
    setProgressTotal(''); setGameTTB(''); setTtbTiers(null); setVolumeTotal(''); setVolumeCurrent('')
  }

  // Anything filled in by hand makes leaving ask first. A search pick on its
  // own is quick to find again.
  const filledIn = !onSearchStep && !!(
    title.trim() !== (selected?.title ?? '') ||
    (!selected && (progressTotal || gameTTB || coverUrl)) ||
    notes.trim() || rating || rankInput || dateStarted || dateCompleted || volumeCurrent ||
    checklist.length || recipe !== EMPTY_RECIPE || status !== 'backlog' || isPrivate
  )
  async function leave(then: () => void) {
    if (filledIn && !(await confirm({
      title: 'Discard this entry?',
      body: 'What you filled in has not been added yet.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep Editing',
      danger: true,
    }))) return
    then()
  }

  const lead = !onSearchStep && searchType
    ? <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={backToSearch} aria-label="Back to the search"><ArrowLeft size={18} aria-hidden="true" /></button>
    : onBack
      ? <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => leave(onBack)} aria-label="Pick a different hobby"><ArrowLeft size={18} aria-hidden="true" /></button>
      : undefined

  const subtypeChips = hobbyId === 'books' && (
    <div className="field">
      <span className="label" id="add-type-label">Type</span>
      <div className="chips" role="group" aria-labelledby="add-type-label">
        {BOOK_SUBTYPES.map((st) => (
          <button key={st.id} type="button" className="chip" aria-pressed={bookSubtype === st.id} onClick={() => setBookSubtype(st.id)}>{st.label}</button>
        ))}
      </div>
    </div>
  )

  return (
    <Dialog title={`Add to ${hobby.pluralLabel}`} onClose={() => leave(onClose)} width={540} lead={lead}
      footer={onSearchStep ? undefined : (
        <>
          <button type="button" className="btn" onClick={() => leave(onClose)}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving || !title.trim()}>{saving ? 'Adding…' : `Add ${kindLabel}`}</button>
        </>
      )}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...accentVar(accent) }}>
        {onSearchStep ? (
          <>
            {subtypeChips}
            <div className="field">
              <label className="label" htmlFor="add-search">Search for a title</label>
              <div style={{ position: 'relative' }}>
                <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                <input id="add-search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${hobby.pluralLabel.toLowerCase()}`} autoFocus autoComplete="off" style={{ paddingLeft: 36 }} />
              </div>
            </div>
            <div aria-live="polite">
              {searching && results.length === 0 && <p className="hint">Searching…</p>}
              {!searching && query.trim().length >= 2 && results.length === 0 && <p className="hint">No matches for “{query.trim()}”.</p>}
              {results.length > 0 && (
                <ul className="rows" style={{ maxHeight: 320, overflowY: 'auto' }}>
                  {results.map((r) => (
                    <li key={`${r.external_source}-${r.external_id}`}>
                      <button type="button" className="row" onClick={() => pick(r)} style={{ width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', padding: 8 }}>
                        {r.cover_url
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={r.cover_url} alt="" width={32} height={48} style={{ width: 32, height: 48, objectFit: 'cover', flexShrink: 0 }} loading="lazy" decoding="async" />
                          : <span style={{ width: 32, height: 48, background: 'var(--bg-base)', flexShrink: 0 }} />}
                        <span className="row-main">
                          <span className="row-title" style={{ display: 'block' }}>{r.title}</span>
                          {r.year && <span className="row-sub" style={{ display: 'block' }}>{r.year}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="hint">
              Not in the catalog? <button type="button" className="link-btn" onClick={byHand}>Add it by hand</button>
            </p>
          </>
        ) : (
          <>
            {selected && (
              <div className="row" style={{ background: 'var(--bg-base)' }}>
                {coverUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={coverUrl} alt="" width={40} height={60} style={{ width: 40, height: 60, objectFit: 'cover', flexShrink: 0 }} />
                  : null}
                <span className="row-main">
                  <span className="row-title" style={{ display: 'block' }}>{selected.title}</span>
                  <span className="row-sub" style={{ display: 'block' }}>{[selected.year, enriching ? 'Fetching details…' : null].filter(Boolean).join(' · ') || 'From the catalog'}</span>
                </span>
                <button type="button" className="link-btn" onClick={backToSearch}>Change</button>
              </div>
            )}
            {!selected && subtypeChips}

            <div className="field">
              <label className="label" htmlFor="add-title">Title</label>
              <input id="add-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isRecipe ? 'Recipe name' : 'Title'} autoFocus={!selected} required />
            </div>

            <div className="field">
              <span className="label" id="add-status-label">Status</span>
              <div className="chips" role="group" aria-labelledby="add-status-label">
                {statusesFor(hobby).map((st) => (
                  <button key={st} type="button" className="chip" aria-pressed={status === st} onClick={() => setStatus(st)} style={accentVar(STATUS_COLORS[st])}>{statusLabelFor(hobby, st)}</button>
                ))}
              </div>
            </div>

            {(status === 'in_progress' || status === 'completed') && (
              <div className="field-row">
                <div className="field">
                  <label className="label" htmlFor="add-date-started">{status === 'completed' ? 'Started (optional)' : 'Started'}</label>
                  <input id="add-date-started" className="input" type="date" max={todayIso()} value={dateStarted || (status === 'in_progress' ? todayIso() : '')} onChange={(e) => setDateStarted(e.target.value)} />
                </div>
                {status === 'completed' && (
                  <div className="field">
                    <label className="label" htmlFor="add-date-completed">{isRecipe ? 'First made' : statusLabelFor(hobby, 'completed')}</label>
                    <input id="add-date-completed" className="input" type="date" max={todayIso()} value={dateCompleted || todayIso()} onChange={(e) => setDateCompleted(e.target.value)} />
                  </div>
                )}
              </div>
            )}

            {status === 'backlog' && (
              <div className="field">
                <label className="label" htmlFor="add-rank">{isRecipe ? 'To-try rank (optional)' : 'Backlog rank (optional)'}</label>
                <input id="add-rank" className="input" type="number" inputMode="numeric" min={1} value={rankInput} onChange={(e) => setRankInput(e.target.value)} placeholder="Goes to the bottom" />
              </div>
            )}

            {hobbyId === 'games' && ttbTiers && (
              <div className="field">
                <span className="label" id="add-ttb-label">Completion time</span>
                <div className="chips" role="group" aria-labelledby="add-ttb-label">
                  {([['Rushed', 'hastily'], ['Main', 'normally'], ['100%', 'completely']] as const).map(([lbl, key]) => {
                    const v = ttbTiers[key]
                    if (v == null) return null
                    return <button key={key} type="button" className="chip" aria-pressed={gameTTB === String(v)} onClick={() => setGameTTB(String(v))}>{lbl} · {v}h</button>
                  })}
                </div>
              </div>
            )}

            {(!hobby.hideRating || isGame || showTotal) && (
              <div className="field-row">
                {!hobby.hideRating && (
                  <div className="field">
                    <label className="label" htmlFor="add-rating">Rating out of 10</label>
                    <input id="add-rating" className="input" type="number" inputMode="decimal" min={0} max={10} step={0.5} value={rating} onChange={(e) => setRating(e.target.value)} placeholder="None" />
                  </div>
                )}
                {isGame && (
                  <div className="field">
                    <label className="label" htmlFor="add-ttb">Time to beat (hours)</label>
                    <input id="add-ttb" className="input" type="number" inputMode="decimal" min={0} step={0.5} value={gameTTB} onChange={(e) => setGameTTB(e.target.value)} placeholder={enriching ? 'Fetching…' : 'Not set'} />
                  </div>
                )}
                {showTotal && (
                  <div className="field">
                    <label className="label" htmlFor="add-total">Total ({totalUnit})</label>
                    <input id="add-total" className="input" type="number" inputMode="decimal" min={0} value={progressTotal} onChange={(e) => setProgressTotal(e.target.value)} placeholder={enriching ? 'Fetching…' : 'Not set'} />
                  </div>
                )}
              </div>
            )}

            {hobbyId === 'books' && bookSubtype === 'manga' && (
              <div className="field-row">
                <div className="field">
                  <label className="label" htmlFor="add-vol">Volume</label>
                  <input id="add-vol" className="input" type="number" inputMode="numeric" min={0} value={volumeCurrent} onChange={(e) => setVolumeCurrent(e.target.value)} placeholder="Not set" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="add-vols">Volumes in total</label>
                  <input id="add-vols" className="input" type="number" inputMode="numeric" min={0} value={volumeTotal} onChange={(e) => setVolumeTotal(e.target.value)} placeholder="Not set" />
                </div>
              </div>
            )}

            {isRecipe && <RecipeFields value={recipe} onChange={setRecipe} accent={accent} />}
            {hobby.percentBased && <ProjectChecklist items={checklist} accent={accent} onChange={setChecklist} />}

            <div className="field">
              <label className="label" htmlFor="add-cover">{isRecipe ? 'Photo' : 'Cover'}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input id="add-cover" className="input" value={coverUrl.startsWith('data:') ? '(uploaded image)' : coverUrl} onChange={(e) => setCoverUrl(e.target.value)} placeholder="Paste an image link" style={{ flex: 1, minWidth: 0 }} />
                {coverUrl.startsWith('data:') && <button type="button" className="btn" onClick={() => setCoverUrl('')}>Clear</button>}
                <button type="button" className="btn" onClick={() => coverFileRef.current?.click()}><Upload size={15} aria-hidden="true" /> Upload</button>
              </div>
              {coverUrl && !selected && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" style={{ marginTop: 4, height: 84, width: 'auto', objectFit: 'cover' }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} loading="lazy" decoding="async" />
              )}
              <input ref={coverFileRef} type="file" accept="image/*" hidden
                onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setCoverUrl(await compressImage(f, 600)) } catch { setError('Could not read that image.') } if (coverFileRef.current) coverFileRef.current.value = '' }} />
            </div>

            <div className="field">
              <label className="label" htmlFor="add-notes">{isRecipe ? 'Notes for next time' : 'Notes'}</label>
              <textarea id="add-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} spellCheck autoCapitalize="sentences" placeholder={isRecipe ? 'Less salt, longer rest, double the sauce' : 'Optional'} style={{ minHeight: 64 }} />
            </div>

            <button type="button" className="btn" aria-pressed={isPrivate} onClick={() => setIsPrivate((v) => !v)}
              style={{ justifyContent: 'flex-start', ...(isPrivate ? accentVar('var(--danger)') : {}) }}>
              {isPrivate ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              {isPrivate ? 'Only you. Hidden from friends' : 'You and your friends can see it'}
            </button>

            {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: 'var(--danger)' }}>{error}</p>}
          </>
        )}
      </div>
    </Dialog>
  )
}
