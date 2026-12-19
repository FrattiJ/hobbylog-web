'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, ArrowUp, ArrowDown, ListOrdered, GripVertical, ChevronUp, ChevronDown, CheckSquare, Trash2, X, LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import EntryCard from './EntryCard'
import CoverTile from './CoverTile'
import ShelfWall from './ShelfWall'
import AddEntryModal from './AddEntryModal'
import SteamSync from './SteamSync'
import { useToast } from './Toast'
import Dialog from './ui/Dialog'
import { accentVar } from './ui/accent'
import type { Entry, HobbyCategory, EntryStatus, BookSubtype } from '@/types/database'
import { HOBBY_MAP, BOOK_SUBTYPES, STATUS_COLORS, statusesFor, statusLabelFor } from '@/lib/hobbies'
import { MEAL_TAGS, readRecipe } from '@/lib/recipe'
import { getEntriesByHobby, setEntryPriorities, bulkDeleteEntries, bulkSetStatus, bulkSetCompletedDate, ENTRIES_CHANGED_EVENT } from '@/lib/db'
import { todayIso, formatDay } from '@/lib/format'
import { useConfirm } from '@/components/ConfirmDialog'
import { readParam, readParamOneOf, useUrlParams } from '@/lib/urlState'
import { useProgressive } from '@/lib/useProgressive'
import ListFooter from '@/components/ListFooter'
import { lengthBandsFor, lengthBandOf, lengthHours, genresOf, genreCounts } from '@/lib/length'


type SortOption = 'recent' | 'name' | 'release' | 'ttb' | 'rank' | 'added' | 'finished'

const SORT_OPTIONS: { id: SortOption; label: string; defaultDir: 'asc' | 'desc' }[] = [
  { id: 'recent',  label: 'Recent',       defaultDir: 'desc' },
  { id: 'name',    label: 'Name',         defaultDir: 'asc'  },
  { id: 'release', label: 'Release Date', defaultDir: 'desc' },
  { id: 'ttb',     label: 'Time to Beat', defaultDir: 'asc'  },
  { id: 'rank',    label: 'Rank',         defaultDir: 'asc'  },
  { id: 'added',   label: 'Date Added',   defaultDir: 'asc'  },
  { id: 'finished', label: 'Date Finished', defaultDir: 'desc' },
]

function sortValue(e: Entry, by: SortOption): string | number | null {
  if (by === 'name') return e.title.toLowerCase()
  if (by === 'release') {
    const m = e.metadata ?? {}
    if (typeof m.release_year === 'number') return m.release_year
    if (typeof m.year === 'number') return m.year
    if (typeof m.release_date === 'string' && m.release_date) return parseInt(String(m.release_date).slice(0, 4)) || null
    return null
  }
  if (by === 'ttb') return lengthHours(e)
  if (by === 'rank') return e.priority
  if (by === 'added') return e.created_at
  if (by === 'finished') return e.date_completed
  return e.updated_at // recent
}

// Filters survive navigating away and back during a session (cleared on app restart)
interface SavedFilters {
  status?: EntryStatus | 'all'
  subtype?: BookSubtype | 'all'
  mealTag?: string
  length?: string
  genre?: string
  sortBy?: SortOption
  sortDir?: 'asc' | 'desc'
}

function loadSavedFilters(hobbyId: string): SavedFilters {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(sessionStorage.getItem(`hobby-filters:${hobbyId}`) ?? '{}') } catch { return {} }
}

// Covers or compact rows. A reading preference rather than a filter, so it is
// remembered across hobbies and visits, not per page.
type ViewMode = 'grid' | 'list'
const VIEW_KEY = 'hobbylog-library-view'
function loadView(): ViewMode {
  if (typeof window === 'undefined') return 'grid'
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid' } catch { return 'grid' }
}

export default function HobbyPage({ hobbyId }: { hobbyId: HobbyCategory }) {
  const hobby = HOBBY_MAP[hobbyId]
  const [entries, setEntries] = useState<Entry[]>([])
  // A URL that names any filter is taken as the whole story: a shared link to
  // ?status=completed should not also pick up the sort order this browser
  // happened to use last. Session memory only fills in for a bare URL.
  const [saved] = useState<SavedFilters>(() =>
    ['status', 'type', 'meal', 'len', 'genre', 'sort', 'dir', 'q'].some((k) => readParam(k) !== null) ? {} : loadSavedFilters(hobbyId))
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  // Each filter starts from the URL if it names one, otherwise from `saved`,
  // otherwise from the default.
  const [statusFilter, setStatusFilter] = useState<EntryStatus | 'all'>(() =>
    readParamOneOf('status', statusesFor(hobby)) ?? saved.status ?? 'all')
  const [subtypeFilter, setSubtypeFilter] = useState<BookSubtype | 'all'>(() =>
    readParamOneOf('type', BOOK_SUBTYPES.map((s) => s.id)) ?? saved.subtype ?? 'all')
  const [mealTag, setMealTag] = useState<string>(() =>
    readParamOneOf('meal', MEAL_TAGS.map((t) => t.id)) ?? saved.mealTag ?? 'all')
  // Length bands are the hobby's own (a film is short on a different scale
  // from a game), and a hobby with no notion of length has none.
  const lengthBands = lengthBandsFor(hobbyId)
  const [lengthFilter, setLengthFilter] = useState<string>(() =>
    readParamOneOf('len', lengthBands.map((b) => b.id)) ?? saved.length ?? 'all')
  // A genre is free text from the catalog, so it is checked against what the
  // library actually holds once the entries have loaded, not here.
  const [genreFilter, setGenreFilter] = useState<string>(() => readParam('genre') ?? saved.genre ?? 'all')
  const [search, setSearch] = useState(() => readParam('q') ?? '')
  const [view, setViewState] = useState<ViewMode>(loadView)
  const setView = (v: ViewMode) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* private mode */ } }
  const [rankMode, setRankMode] = useState(false)
  const isRecipe = !!hobby.recipe
  const statusOptions: (EntryStatus | 'all')[] = ['all', ...statusesFor(hobby)]
  // Sorting by length needs a length to sort by, and a recipe has no release
  // date. Games keep the name people know the figure by.
  const hasLength = lengthBands.length > 0
  const sortOptions = SORT_OPTIONS
    .filter((o) => (o.id !== 'ttb' || hasLength) && !(isRecipe && o.id === 'release'))
    .map((o) => (o.id === 'ttb' && hobbyId !== 'games' ? { ...o, label: isRecipe ? 'Cook Time' : 'Length' } : o))
  const savedSort = readParamOneOf('sort', SORT_OPTIONS.map((o) => o.id)) ?? saved.sortBy
  const [sortBy, setSortBy] = useState<SortOption>(() => (savedSort === 'ttb' && !hasLength ? 'recent' : savedSort) ?? 'recent')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(() =>
    readParamOneOf('dir', ['asc', 'desc'] as const) ?? saved.sortDir ?? 'desc')
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [draftPos, setDraftPos] = useState<{ id: string; val: string } | null>(null)
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { error: toastError, success: toastSuccess } = useToast()
  const confirm = useConfirm()

  const loadEntries = useCallback(() => {
    getEntriesByHobby(hobbyId).then(setEntries).finally(() => setLoading(false))
  }, [hobbyId])

  useEffect(() => { loadEntries() }, [loadEntries])

  // Persist filters so they survive navigating to an entry and back
  useEffect(() => {
    sessionStorage.setItem(
      `hobby-filters:${hobbyId}`,
      JSON.stringify({ status: statusFilter, subtype: subtypeFilter, mealTag, length: lengthFilter, genre: genreFilter, sortBy, sortDir })
    )
  }, [hobbyId, statusFilter, subtypeFilter, mealTag, lengthFilter, genreFilter, sortBy, sortDir])

  // The same state, mirrored into the URL. Anything at its default is left out.
  useUrlParams({
    status: statusFilter === 'all' ? null : statusFilter,
    type: subtypeFilter === 'all' ? null : subtypeFilter,
    meal: mealTag === 'all' ? null : mealTag,
    len: lengthFilter === 'all' ? null : lengthFilter,
    genre: genreFilter === 'all' ? null : genreFilter,
    sort: sortBy === 'recent' ? null : sortBy,
    dir: sortDir === (SORT_OPTIONS.find((o) => o.id === sortBy)?.defaultDir ?? 'desc') ? null : sortDir,
  })
  useUrlParams({ q: search.trim() || null }, 300)

  // Refresh when entries change anywhere (sidebar quick add, quick log, etc.)
  useEffect(() => {
    window.addEventListener(ENTRIES_CHANGED_EVENT, loadEntries)
    return () => window.removeEventListener(ENTRIES_CHANGED_EVENT, loadEntries)
  }, [loadEntries])

  function toggleSelect(id: string) {
    setSelectedIds((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }
  function exitSelect() { setSelectMode(false); setSelectedIds(new Set()) }
  async function bulkDelete(ids: string[]) {
    if (ids.length === 0 || bulkBusy) return
    const what = ids.length === 1 ? 'this entry' : `these ${ids.length} entries`
    if (!(await confirm({
      title: `Delete ${what}?`,
      body: 'Their sessions, photos and notes go with them. This cannot be undone.',
      confirmLabel: ids.length === 1 ? 'Delete Entry' : `Delete ${ids.length} Entries`,
      danger: true,
    }))) return
    setBulkBusy(true)
    try { await bulkDeleteEntries(ids); toastSuccess(`Deleted ${ids.length} ${ids.length === 1 ? 'entry' : 'entries'}`); exitSelect(); loadEntries() }
    catch { toastError('Could not delete — try again') }
    setBulkBusy(false)
  }
  // Imports and older logs often mark things completed with no date, which
  // leaves them undated on the Shelf. This fills the date in for a selection.
  const [bulkDate, setBulkDate] = useState('')
  async function bulkFinishDate(ids: string[]) {
    if (ids.length === 0 || !bulkDate || bulkBusy) return
    setBulkBusy(true)
    try {
      await bulkSetCompletedDate(ids, bulkDate)
      toastSuccess(`Finish date set to ${formatDay(bulkDate)} for ${ids.length} ${ids.length === 1 ? 'entry' : 'entries'}`)
      exitSelect(); loadEntries()
    } catch { toastError('Could not set the date. Try again.') }
    setBulkBusy(false)
  }
  async function bulkStatus(ids: string[], status: EntryStatus) {
    if (ids.length === 0 || bulkBusy) return
    setBulkBusy(true)
    try { await bulkSetStatus(ids, status); toastSuccess(`Moved ${ids.length} to ${statusLabelFor(hobby, status)}`); exitSelect(); loadEntries() }
    catch { toastError('Could not update — try again') }
    setBulkBusy(false)
  }

  const byPriority = (a: Entry, b: Entry) => (a.priority ?? 1e9) - (b.priority ?? 1e9)

  // Parsed once per render rather than once per entry per pill.
  const mealTagsOf = new Map(isRecipe ? entries.map((e) => [e.id, readRecipe(e.metadata).meal_tags]) : [])

  // What the two narrowing filters can offer, counted over the status tab that
  // is open so the numbers match what choosing one would leave on screen.
  const inTab = statusFilter === 'all' ? entries : entries.filter((e) => e.status === statusFilter)
  const genreOptions = genreCounts(inTab)
  const lengthCounts = new Map(lengthBands.map((b) => [b.id, 0]))
  for (const e of inTab) { const b = lengthBandOf(e); if (b) lengthCounts.set(b.id, (lengthCounts.get(b.id) ?? 0) + 1) }
  const anyLength = entries.some((e) => lengthHours(e) != null)
  // A genre carried over from another visit, or typed into the URL, that this
  // tab does not hold is treated as no filter rather than as "no matches".
  const activeGenre = genreOptions.find((g) => g.genre.toLowerCase() === genreFilter.toLowerCase())?.genre ?? null

  const filtered = entries.filter((e) => {
    if (statusFilter !== 'all' && e.status !== statusFilter) return false
    if (hobbyId === 'books' && subtypeFilter !== 'all' && e.book_subtype !== subtypeFilter) return false
    if (isRecipe && mealTag !== 'all' && !mealTagsOf.get(e.id)?.includes(mealTag)) return false
    if (lengthFilter !== 'all' && lengthBandOf(e)?.id !== lengthFilter) return false
    if (activeGenre && !genresOf(e).some((g) => g.toLowerCase() === activeGenre.toLowerCase())) return false
    if (search && !e.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  // Sorted view: chosen field, nulls always last regardless of direction
  const display = [...filtered].sort((a, b) => {
    const av = sortValue(a, sortBy)
    const bv = sortValue(b, sortBy)
    if (av == null && bv == null) return 0
    if (av == null) return 1
    if (bv == null) return -1
    const cmp = typeof av === 'string' ? av.localeCompare(bv as string) : (av as number) - (bv as number)
    return sortDir === 'asc' ? cmp : -cmp
  })

  // Mount the visible list in batches; any change to what is listed restarts it.
  const paged = useProgressive(display.length, [hobbyId, statusFilter, subtypeFilter, mealTag, lengthFilter, genreFilter, sortBy, sortDir, search, view].join('|'))
  const visible = display.slice(0, paged.shown)

  function handleSortChange(by: SortOption) {
    setSortBy(by)
    setSortDir(SORT_OPTIONS.find((o) => o.id === by)?.defaultDir ?? 'desc')
  }

  // Rank mode ignores the search box so renumbering always covers the whole backlog
  const ranked = entries.filter((e) => e.status === 'backlog').sort(byPriority)

  async function applyOrder(list: Entry[]) {
    const ids = list.map((e) => e.id)
    // Optimistic local update so rows move instantly
    setEntries((prev) => prev.map((e) => {
      const idx = ids.indexOf(e.id)
      return idx >= 0 ? { ...e, priority: idx + 1 } : e
    }))
    await setEntryPriorities(ids)
  }

  function moveTo(from: number, to: number) {
    const clamped = Math.max(0, Math.min(ranked.length - 1, to))
    if (from === clamped) return
    const list = [...ranked]
    const [item] = list.splice(from, 1)
    list.splice(clamped, 0, item)
    applyOrder(list)
  }

  function commitDraftPos(index: number) {
    if (!draftPos) return
    const target = parseInt(draftPos.val)
    setDraftPos(null)
    if (!isNaN(target)) moveTo(index, target - 1)
  }

  if (loading) {
    return (
      <div className="page" aria-busy="true" aria-label="Loading">
        <div className="page-head"><h1 className="page-title">{hobby.pluralLabel}</h1></div>
        <div className="cover-grid">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="mech-skeleton" style={{ aspectRatio: '2 / 3', animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      </div>
    )
  }

  const finished = entries.filter((e) => e.status === 'completed').length
  // Narrowing filters in use, for the count on the phone's Filters button.
  const activeFilters = (lengthFilter !== 'all' ? 1 : 0) + (activeGenre ? 1 : 0)
  const showShelf = view === 'grid' && statusFilter === 'completed' && sortBy === 'recent' && !selectMode && !isRecipe

  const sortControls = (
    <>
      <select className="select select-tool" value={sortBy} aria-label="Sort by" onChange={(e) => handleSortChange(e.target.value as SortOption)}>
        {sortOptions.map((o) => <option key={o.id} value={o.id}>Sort: {o.label}</option>)}
      </select>
      <button type="button" className="btn btn-icon" onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
        aria-label={sortDir === 'asc' ? 'Sorted ascending. Switch to descending' : 'Sorted descending. Switch to ascending'} title={sortDir === 'asc' ? 'Ascending' : 'Descending'}>
        {sortDir === 'asc' ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
      </button>
    </>
  )
  // Narrow by length and genre. Each appears only when the library has
  // something for it to work on, and is outlined while it is in use.
  const hasNarrow = !rankMode && (anyLength || genreOptions.length > 1 || !!activeGenre)
  const narrowControls = hasNarrow && (
    <>
      {anyLength && (
        <select className={`select select-tool${lengthFilter !== 'all' ? ' on' : ''}`} value={lengthFilter} aria-label={isRecipe ? 'Filter by cook time' : 'Filter by length'}
          onChange={(e) => setLengthFilter(e.target.value)}>
          <option value="all">{isRecipe ? 'Any cook time' : 'Any length'}</option>
          {lengthBands.map((b) => <option key={b.id} value={b.id}>{b.label} ({lengthCounts.get(b.id) ?? 0})</option>)}
        </select>
      )}
      {(genreOptions.length > 1 || activeGenre) && (
        <select className={`select select-tool${activeGenre ? ' on' : ''}`} value={activeGenre ?? 'all'} aria-label="Filter by genre"
          onChange={(e) => setGenreFilter(e.target.value)}>
          <option value="all">Any genre</option>
          {genreOptions.map((g) => <option key={g.genre} value={g.genre}>{g.genre} ({g.count})</option>)}
        </select>
      )}
    </>
  )
  const viewToggle = !rankMode && (
    <div className="segmented" role="group" aria-label="View">
      {([['grid', LayoutGrid, 'Covers'], ['list', List, 'List']] as const).map(([id, Icon, label]) => (
        <button key={id} type="button" className="btn btn-icon" onClick={() => setView(id)} aria-pressed={view === id} aria-label={`${label} view`} title={`${label} view`}>
          <Icon size={18} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
  const modeButtons = (
    <>
      {statusFilter === 'backlog' && (
        <button type="button" className="btn" onClick={() => setRankMode((v) => !v)} aria-pressed={rankMode}>
          <ListOrdered size={16} aria-hidden="true" />
          {rankMode ? 'Done Ranking' : isRecipe ? 'Rank To-Try List' : 'Rank Backlog'}
        </button>
      )}
      {!rankMode && entries.length > 0 && (
        <button type="button" className="btn" onClick={() => (selectMode ? exitSelect() : setSelectMode(true))} aria-pressed={selectMode}>
          <CheckSquare size={16} aria-hidden="true" />
          {selectMode ? 'Done Selecting' : 'Select'}
        </button>
      )}
    </>
  )

  return (
    <div className="page" style={accentVar(hobby.accent)}>
      <div className="page-head">
        <div>
          <h1 className="page-title">{hobby.pluralLabel}</h1>
          <p className="page-sub">
            {entries.length} {entries.length === 1 ? 'entry' : 'entries'}{finished > 0 ? `, ${finished} ${statusLabelFor(hobby, 'completed').toLowerCase()}` : ''}
          </p>
        </div>
        <div className="page-actions">
          {hobbyId === 'games' && <SteamSync onSynced={loadEntries} />}
          <button type="button" className="btn btn-accent" onClick={() => setShowModal(true)}>
            <Plus size={16} aria-hidden="true" /> Add {hobby.label}
          </button>
        </div>
      </div>

      {/* Status tabs, each with how many it holds */}
      <div className="chips scroll" role="tablist" aria-label="Filter by status" style={{ marginBottom: 10 }}>
        {statusOptions.map((st) => {
          const count = st === 'all' ? entries.length : entries.filter((e) => e.status === st).length
          return (
            <button key={st} type="button" role="tab" className="chip" aria-selected={statusFilter === st}
              style={st === 'all' ? undefined : accentVar(STATUS_COLORS[st])}
              onClick={() => {
                setStatusFilter(st)
                if (st === 'backlog') { setSortBy('rank'); setSortDir('asc') }
                else { setRankMode(false); if (sortBy === 'rank') handleSortChange('recent') }
              }}>
              {st === 'all' ? 'All' : statusLabelFor(hobby, st)}
              <span className="count">{count}</span>
            </button>
          )
        })}
      </div>

      {/* Book sub-types */}
      {hobbyId === 'books' && entries.length > 0 && (
        <div className="chips scroll" role="tablist" aria-label="Filter by type" style={{ marginBottom: 10 }}>
          {[{ id: 'all' as const, label: 'All types', count: entries.length },
            ...BOOK_SUBTYPES.map((st) => ({ id: st.id, label: st.label, count: entries.filter((e) => e.book_subtype === st.id).length })).filter((st) => st.count > 0),
          ].map((st) => {
            const active = subtypeFilter === st.id
            return (
              <button key={st.id} type="button" role="tab" className="chip" aria-selected={active}
                onClick={() => setSubtypeFilter(st.id === 'all' ? 'all' : active ? 'all' : st.id)}>
                {st.label}<span className="count">{st.count}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Meal / course tabs */}
      {isRecipe && entries.length > 0 && (
        <div className="chips scroll" role="tablist" aria-label="Filter by meal or course" style={{ marginBottom: 10 }}>
          {[{ id: 'all', label: 'All meals', count: entries.length },
            ...MEAL_TAGS.map((t) => ({ id: t.id, label: t.label, count: entries.filter((e) => mealTagsOf.get(e.id)?.includes(t.id)).length })).filter((t) => t.count > 0 || t.id === mealTag),
          ].map((t) => {
            const active = mealTag === t.id
            return (
              <button key={t.id} type="button" role="tab" className="chip" aria-selected={active} onClick={() => setMealTag(active ? 'all' : t.id)}>
                {t.label}<span className="count">{t.count}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Toolbar. On a laptop every control sits in one row; on a phone the
          search stays and the rest moves into the Filters panel. */}
      <div className="lib-tools">
        <input type="search" className="input lib-search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${hobby.pluralLabel.toLowerCase()}`} aria-label={`Search ${hobby.pluralLabel}`} autoComplete="off" />
        <div className="lib-tools-wide">
          {sortControls}
          {narrowControls}
          {viewToggle}
          <span style={{ flex: 1 }} />
          {modeButtons}
        </div>
        <button type="button" className="btn lib-tools-narrow" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters{activeFilters > 0 && <span className="count num">{activeFilters}</span>}
        </button>
      </div>

      {filtersOpen && (
        <Dialog title="Sort and filter" onClose={() => setFiltersOpen(false)} width={420}
          footer={(
            <>
              {activeFilters > 0 && <button type="button" className="btn btn-ghost" onClick={() => { setLengthFilter('all'); setGenreFilter('all') }}>Clear Filters</button>}
              <span className="spacer" />
              <button type="button" className="btn btn-primary" onClick={() => setFiltersOpen(false)}>Show {display.length} {display.length === 1 ? 'Entry' : 'Entries'}</button>
            </>
          )}>
          <div className="lib-sheet">
            <div className="field"><span className="label">Sort</span><div style={{ display: 'flex', gap: 8 }}>{sortControls}</div></div>
            {hasNarrow && <div className="field"><span className="label">Narrow down</span><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{narrowControls}</div></div>}
            {viewToggle && <div className="field"><span className="label">Show as</span>{viewToggle}</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} onClick={() => setFiltersOpen(false)}>{modeButtons}</div>
          </div>
        </Dialog>
      )}

      {/* Rank mode: the ordered backlog with reorder controls */}
      {rankMode && statusFilter === 'backlog' ? (
        ranked.length === 0 ? (
          <div className="empty"><h2 className="empty-title">Nothing to rank yet</h2><p>Your backlog is empty.</p></div>
        ) : (
          <div style={{ maxWidth: 760 }}>
            <p className="hint" style={{ marginBottom: 10 }}>Drag rows, type a position number, or use the arrows.</p>
            <ol className="rows">
              {ranked.map((e, i) => {
                const isOver = dragOverIndex === i && dragIndex !== i
                return (
                  <li key={e.id} className="row" draggable
                    onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', String(i)); ev.dataTransfer.effectAllowed = 'move'; setDragIndex(i) }}
                    onDragOver={(ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; if (dragOverIndex !== i) setDragOverIndex(i) }}
                    onDrop={(ev) => { ev.preventDefault(); if (dragIndex != null) moveTo(dragIndex, i); setDragIndex(null); setDragOverIndex(null) }}
                    onDragEnd={() => { setDragIndex(null); setDragOverIndex(null) }}
                    style={{
                      cursor: 'grab', opacity: dragIndex === i ? 0.4 : 1, contentVisibility: 'auto', containIntrinsicSize: 'auto 70px',
                      ...(isOver ? { borderColor: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 10%, var(--bg-card))' } : {}),
                    }}>
                    <GripVertical size={16} aria-hidden="true" style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                    <input type="number" className="input input-sm input-num num" min={1} max={ranked.length} aria-label={`Position of ${e.title}`}
                      value={draftPos?.id === e.id ? draftPos.val : i + 1}
                      onFocus={() => setDraftPos({ id: e.id, val: String(i + 1) })}
                      onChange={(ev) => setDraftPos({ id: e.id, val: ev.target.value })}
                      onBlur={() => commitDraftPos(i)}
                      onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur() }}
                      onClick={(ev) => (ev.target as HTMLInputElement).select()}
                      style={{ width: 56, flexShrink: 0, fontWeight: 600 }} />
                    {e.cover_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.cover_url} alt="" draggable={false} width={32} height={48} style={{ width: 32, height: 48, objectFit: 'cover', flexShrink: 0 }} loading="lazy" decoding="async" />
                    )}
                    <div className="row-main">
                      <p className="row-title">{e.title}</p>
                      {i === 0 && <p className="row-sub ink">Up next</p>}
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      {([['up', -1, ArrowUp, i === 0], ['down', 1, ArrowDown, i === ranked.length - 1]] as const).map(([key, dir, Icon, disabled]) => (
                        <button key={key} type="button" className="btn btn-icon btn-sm" onClick={() => moveTo(i, i + dir)} disabled={disabled}
                          aria-label={`Move ${e.title} ${key}`}>
                          <Icon size={15} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">{entries.length === 0 ? `Nothing in ${hobby.pluralLabel} yet` : 'No matches'}</h2>
          <p>{entries.length === 0 ? `Add your first ${hobby.label.toLowerCase()} and it shows up here.` : 'Nothing here fits that search and those filters.'}</p>
          <div className="empty-actions">
            {entries.length > 0 && (lengthFilter !== 'all' || activeGenre || search) && (
              <button type="button" className="btn" onClick={() => { setLengthFilter('all'); setGenreFilter('all'); setSearch('') }}>Clear Search and Filters</button>
            )}
            {entries.length === 0 && (
              <button type="button" className="btn btn-accent" onClick={() => setShowModal(true)}><Plus size={16} aria-hidden="true" /> Add {hobby.label}</button>
            )}
          </div>
        </div>
      ) : (
        <>
          {selectMode && (() => {
            const allIds = display.map((e) => e.id)
            const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id))
            const sel = allIds.filter((id) => selectedIds.has(id))
            const none = !sel.length || bulkBusy
            return (
              <div className="select-bar" role="region" aria-label="Selection">
                <button type="button" className="btn btn-sm" onClick={() => setSelectedIds(allSelected ? new Set() : new Set(allIds))}>
                  <CheckSquare size={15} aria-hidden="true" /> {allSelected ? 'Clear All' : `Select All (${allIds.length})`}
                </button>
                <span className="muted small" role="status">{sel.length} selected</span>
                <span style={{ flex: 1 }} />
                {(['in_progress', 'completed', 'backlog', 'wishlist'] as const).filter((st) => statusesFor(hobby).includes(st)).map((st) => (
                  <button key={st} type="button" className="btn btn-sm" disabled={none} onClick={() => bulkStatus(sel, st)}>Move to {statusLabelFor(hobby, st)}</button>
                ))}
                {statusFilter === 'completed' && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <input type="date" className="input input-sm" aria-label="Finish date for the selected entries" max={todayIso()} value={bulkDate} onChange={(e) => setBulkDate(e.target.value)} style={{ width: 'auto' }} />
                    <button type="button" className="btn btn-sm" disabled={none || !bulkDate} onClick={() => bulkFinishDate(sel)}>Set Finish Date</button>
                  </span>
                )}
                <button type="button" className="btn btn-sm btn-danger" disabled={none} onClick={() => bulkDelete(sel)}><Trash2 size={14} aria-hidden="true" /> Delete</button>
                <button type="button" className="btn btn-sm btn-icon btn-ghost" onClick={exitSelect} aria-label="Stop selecting"><X size={16} aria-hidden="true" /></button>
              </div>
            )
          })()}
          {view === 'list' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: 12 }}>
              {visible.map((entry, i) => (
                <EntryCard key={entry.id} entry={entry} index={i} showType={hobbyId === 'books'}
                  selectable={selectMode} selected={selectedIds.has(entry.id)} onToggleSelect={toggleSelect} />
              ))}
            </div>
          ) : showShelf ? (
            // Finished things get the shelf: by year, newest first. It pages itself.
            <ShelfWall entries={display} />
          ) : (
            <div className="cover-grid">
              {visible.map((entry) => (
                <CoverTile key={entry.id} entry={entry} showStatus={statusFilter === 'all'}
                  selectable={selectMode} selected={selectedIds.has(entry.id)} onToggleSelect={toggleSelect} />
              ))}
            </div>
          )}
          {!showShelf && <ListFooter sentinel={paged.sentinel} shown={paged.shown} total={display.length} done={paged.done} more={paged.more} />}
        </>
      )}

      {showModal && <AddEntryModal hobbyId={hobbyId} onClose={() => setShowModal(false)} onAdded={loadEntries} />}
    </div>
  )
}
