'use client'

import { useState, useEffect } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import EntryCard from '@/components/EntryCard'
import type { Entry, HobbyCategory, EntryStatus } from '@/types/database'
import { STATUS_LABELS, STATUS_COLORS } from '@/lib/hobbies'
import { getAllEntries, ENTRIES_CHANGED_EVENT } from '@/lib/db'
import { useHobbies } from '@/components/HobbyContext'
import { readParam, readParamOneOf, useUrlParams } from '@/lib/urlState'
import { HOBBIES } from '@/lib/hobbies'
import { useProgressive } from '@/lib/useProgressive'
import ListFooter from '@/components/ListFooter'
import { accentVar } from '@/components/ui/accent'
import Dialog from '@/components/ui/Dialog'

const STATUS_OPTIONS: (EntryStatus | 'all')[] = ['all', 'wishlist', 'backlog', 'in_progress', 'completed', 'dropped']

type SortKey = 'recent' | 'name' | 'rating' | 'added'

export default function SearchPage() {
  const { enabledHobbies } = useHobbies()
  const [entries, setEntries] = useState<Entry[]>([])
  // Every filter is read from the URL on arrival and written back as it
  // changes, so a search can be bookmarked or sent to someone.
  const [query, setQuery] = useState(() => readParam('q') ?? '')
  const [hobbyFilter, setHobbyFilter] = useState<HobbyCategory | 'all'>(() => readParamOneOf('hobby', HOBBIES.map((h) => h.id)) ?? 'all')
  const [statusFilter, setStatusFilter] = useState<EntryStatus | 'all'>(() => readParamOneOf('status', STATUS_OPTIONS) ?? 'all')
  const [minRating, setMinRating] = useState(() => { const v = readParam('min'); return v && !isNaN(parseFloat(v)) ? v : '' })
  const [sort, setSort] = useState<SortKey>(() => readParamOneOf('sort', ['recent', 'name', 'rating', 'added'] as const) ?? 'recent')
  const [filtersOpen, setFiltersOpen] = useState(false)
  useUrlParams({
    hobby: hobbyFilter === 'all' ? null : hobbyFilter,
    status: statusFilter === 'all' ? null : statusFilter,
    min: minRating || null,
    sort: sort === 'recent' ? null : sort,
  })
  useUrlParams({ q: query.trim() || null }, 300)

  useEffect(() => {
    const load = () => getAllEntries().then(setEntries)
    load()
    window.addEventListener(ENTRIES_CHANGED_EVENT, load)
    return () => window.removeEventListener(ENTRIES_CHANGED_EVENT, load)
  }, [])

  const filtered = entries
    .filter((e) => {
      if (query && !e.title.toLowerCase().includes(query.toLowerCase())) return false
      if (hobbyFilter !== 'all' && e.hobby_category !== hobbyFilter) return false
      if (statusFilter !== 'all' && e.status !== statusFilter) return false
      if (minRating && (e.rating == null || e.rating < parseFloat(minRating))) return false
      return true
    })
    .sort((a, b) => {
      if (sort === 'recent') return b.updated_at.localeCompare(a.updated_at)
      if (sort === 'name')   return a.title.localeCompare(b.title)
      if (sort === 'rating') return (b.rating ?? -1) - (a.rating ?? -1)
      if (sort === 'added')  return b.created_at.localeCompare(a.created_at)
      return 0
    })

  function pill(label: string, active: boolean, onClick: () => void, accent?: string) {
    return (
      <button key={label} type="button" className="chip" aria-pressed={active} onClick={onClick} style={accent ? accentVar(accent) : undefined}>
        {label}
      </button>
    )
  }

  const paged = useProgressive(filtered.length, [query, hobbyFilter, statusFilter, minRating, sort].join('|'))

  const filterRow = (label: string, children: React.ReactNode, id: string) => (
    <div className="search-filter">
      <span className="label" id={id}>{label}</span>
      <div className="chips scroll" role="group" aria-labelledby={id}>{children}</div>
    </div>
  )

  const activeFilters = (hobbyFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (minRating ? 1 : 0)
  const clearFilters = () => { setHobbyFilter('all'); setStatusFilter('all'); setMinRating('') }
  const filters = (
    <>
      {filterRow('Hobby', <>
        {pill('All', hobbyFilter === 'all', () => setHobbyFilter('all'))}
        {enabledHobbies.map((h) => pill(h.pluralLabel, hobbyFilter === h.id, () => setHobbyFilter(hobbyFilter === h.id ? 'all' : h.id), h.accent))}
      </>, 'sf-hobby')}
      {filterRow('Status', STATUS_OPTIONS.map((st) => pill(st === 'all' ? 'All' : STATUS_LABELS[st], statusFilter === st, () => setStatusFilter(st), st === 'all' ? undefined : STATUS_COLORS[st])), 'sf-status')}
      <div className="search-filter">
        <label className="label" htmlFor="sf-min">Rated at least</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input id="sf-min" className="input input-sm input-num" type="number" inputMode="decimal" min={1} max={10} step={0.5}
            value={minRating} onChange={(e) => setMinRating(e.target.value)} placeholder="Any" style={{ width: 76 }} />
          {minRating && <button type="button" className="link-btn" onClick={() => setMinRating('')}>Clear</button>}
        </div>
      </div>
      {filterRow('Sort', <>
        {pill('Recent', sort === 'recent', () => setSort('recent'))}
        {pill('Name', sort === 'name', () => setSort('name'))}
        {pill('Rating', sort === 'rating', () => setSort('rating'))}
        {pill('Date Added', sort === 'added', () => setSort('added'))}
      </>, 'sf-sort')}
    </>
  )

  return (
    <div className="page">
      <div className="page-head"><h1 className="page-title">Search</h1></div>

      {/* On a phone the filters move into a panel, so results start near the top. */}
      <div className="lib-tools" style={{ marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <Search size={18} aria-hidden="true" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', pointerEvents: 'none' }} />
          <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your titles"
            autoFocus aria-label="Search titles" autoComplete="off" style={{ paddingLeft: 42, minHeight: 48, fontSize: 16 }} />
        </div>
        <button type="button" className="btn filters-btn" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog" style={{ minHeight: 48 }}>
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters{activeFilters > 0 && <span className="count num">{activeFilters}</span>}
        </button>
      </div>

      <section className="card filters-wide" aria-label="Filters" style={{ marginBottom: 20, padding: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{filters}</div>
      </section>

      {filtersOpen && (
        <Dialog title="Sort and filter" onClose={() => setFiltersOpen(false)} width={420}
          footer={(
            <>
              {activeFilters > 0 && <button type="button" className="btn btn-ghost" onClick={clearFilters}>Clear Filters</button>}
              <span className="spacer" />
              <button type="button" className="btn btn-primary" onClick={() => setFiltersOpen(false)}>Show {filtered.length} {filtered.length === 1 ? 'Entry' : 'Entries'}</button>
            </>
          )}>
          <div className="lib-sheet">{filters}</div>
        </Dialog>
      )}

      <p className="muted" role="status" style={{ fontSize: 14, margin: '0 0 14px' }}>
        {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'} found
      </p>

      {filtered.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">No entries match</h2>
          <p>Try other filters or a different search.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: 12 }}>
          {filtered.slice(0, paged.shown).map((e) => <EntryCard key={e.id} entry={e} />)}
        </div>
      )}
      {filtered.length > 0 && (
        <ListFooter sentinel={paged.sentinel} shown={paged.shown} total={filtered.length} done={paged.done} more={paged.more} />
      )}
    </div>
  )
}
