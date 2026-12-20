'use client'

import { useEffect, useState } from 'react'
import { reviewOf } from '@/lib/review'
import { titleKey, tasteMatch } from '@/lib/social'
import { ArrowLeft, Star, Plus, Check } from 'lucide-react'
import { getFriendEntries, getAllEntries, addToMyBacklog } from '@/lib/db'
import { HOBBY_MAP, HOBBIES, STATUS_LABELS, STATUS_COLORS, statusLabelFor } from '@/lib/hobbies'
import type { Entry, HobbyCategory } from '@/types/database'
import FriendEntryDetail from './FriendEntryDetail'
import { useToast } from './Toast'
import { useProgressive } from '@/lib/useProgressive'
import ListFooter from './ListFooter'
import { getFriendLists, type HobbyList } from '@/lib/lists'
import { accentVar } from './ui/accent'
import Avatar from './ui/Avatar'

const keyOf = titleKey

type SortKey = 'recent' | 'rating' | 'title'

export default function FriendLibrary({ friendId, username, avatarUrl, onBack, initialEntryId }: { friendId: string; username: string; avatarUrl?: string | null; onBack: () => void; initialEntryId?: string }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [mine, setMine] = useState<Map<string, Entry>>(new Map())
  const [added, setAdded] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [hobbyF, setHobbyF] = useState<'all' | HobbyCategory>('all')
  const [statusF, setStatusF] = useState<'all' | string>('all')
  const [sort, setSort] = useState<SortKey>('recent')
  const [commonOnly, setCommonOnly] = useState(false)
  // Lists this friend has chosen to share, and which one is open.
  const [lists, setLists] = useState<HobbyList[]>([])
  const [listF, setListF] = useState<string>('all')
  const [selected, setSelected] = useState<Entry | null>(null)
  const { error: toastError, success: toastSuccess } = useToast()

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.all([getFriendEntries(friendId), getAllEntries()]).then(([theirs, mineArr]) => {
      if (!alive) return
      const m = new Map<string, Entry>()
      for (const e of mineArr) m.set(keyOf(e), e)
      setMine(m); setEntries(theirs); setLoading(false)
      // Deep-link from the activity feed: open this entry's detail straight away.
      if (initialEntryId) {
        const e0 = theirs.find((t) => t.id === initialEntryId)
        if (e0) setSelected(e0)
      }
    }).catch(() => { if (alive) setLoading(false) })
    // Optional: a friend with nothing shared, or a database without the lists
    // tables yet, both just mean there is no row of lists to show.
    getFriendLists(friendId).then((l) => { if (alive) setLists(l.filter((x) => x.items.length > 0)) }).catch(() => {})
    return () => { alive = false }
  }, [friendId, initialEntryId])

  const iHave = (e: Entry) => mine.has(keyOf(e)) || added.has(keyOf(e))
  const myRatingFor = (e: Entry) => { const m = mine.get(keyOf(e)); return m?.rating != null ? m.rating : null }

  async function add(e: Entry) {
    setAdded((prev) => new Set(prev).add(keyOf(e)))
    try {
      await addToMyBacklog(e)
      toastSuccess(`Added “${e.title}” to your backlog`)
    } catch {
      setAdded((prev) => { const n = new Set(prev); n.delete(keyOf(e)); return n }) // roll back the optimistic mark
      toastError(`Could not add “${e.title}”. Try again.`)
    }
  }

  const completed = entries.filter((e) => e.status === 'completed').length
  const inProgress = entries.filter((e) => e.status === 'in_progress').length
  const backlog = entries.filter((e) => e.status === 'backlog').length
  const commonCount = entries.filter(iHave).length
  const match = tasteMatch([...mine.values()], entries)
  const hobbiesPresent = HOBBIES.filter((h) => entries.some((e) => e.hobby_category === h.id))

  // An open list narrows the library to its entries and puts them in its order.
  const openList = lists.find((l) => l.id === listF) ?? null
  const listOrder = openList ? new Map(openList.items.map((it) => [it.entry_id, it.position])) : null

  const filtered = entries.filter((e) => {
    if (listOrder && !listOrder.has(e.id)) return false
    if (hobbyF !== 'all' && e.hobby_category !== hobbyF) return false
    if (statusF !== 'all' && e.status !== statusF) return false
    if (commonOnly && !iHave(e)) return false
    return true
  })
  const display = [...filtered].sort((a, b) => {
    if (listOrder) return (listOrder.get(a.id) ?? 0) - (listOrder.get(b.id) ?? 0)
    if (sort === 'title') return a.title.localeCompare(b.title)
    if (sort === 'rating') return (b.rating ?? -1) - (a.rating ?? -1)
    return a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0
  })
  const paged = useProgressive(display.length, [hobbyF, statusF, sort, String(commonOnly), listF].join('|'))

  const stat = (n: number, label: string) => (
    <div key={label}><dt>{label}</dt><dd>{n.toLocaleString()}</dd></div>
  )

  if (selected) {
    return (
      <FriendEntryDetail
        entry={selected}
        username={username}
        iHave={iHave(selected)}
        myRating={myRatingFor(selected)}
        onBack={() => setSelected(null)}
        onAdd={add}
      />
    )
  }

  const review = (e: Entry) => reviewOf(e)

  return (
    <div>
      <button type="button" className="link-btn" onClick={onBack} style={{ marginBottom: 20 }}>
        <ArrowLeft size={16} aria-hidden="true" /> Friends
      </button>

      <div className="page-head" style={{ alignItems: 'center', justifyContent: 'flex-start', gap: 14 }}>
        <Avatar url={avatarUrl} name={username} size={56} />
        <h1 className="page-title" style={{ textTransform: 'none' }}>{username}</h1>
      </div>

      <dl className="figures" style={{ marginBottom: 20 }}>
        <div>
          <dt>Taste match</dt>
          <dd>{match.pct != null ? `${match.pct}%` : 'Not yet'}</dd>
          <span className="fig-note">{match.pct != null ? `On their top ${match.favourites.length} you've rated` : `Rate 3 of their favourites to see it`}</span>
        </div>
        {stat(entries.length, 'Tracked')}
        {stat(completed, 'Completed')}
        {stat(inProgress, 'In progress')}
        {stat(backlog, 'Backlog')}
        {stat(commonCount, 'In common')}
      </dl>

      {match.favourites.length > 0 && (
        <section className="card" aria-labelledby="fav-title" style={{ marginBottom: 20 }}>
          <div className="card-head">
            <h2 id="fav-title" className="card-title">Their favourites you&apos;ve rated</h2>
            <span className="muted small">Theirs · yours</span>
          </div>
          <ol className="fav-list">
            {match.favourites.map(({ theirs: t, mine: m }) => (
              <li key={t.id} className="fav-row">
                <button type="button" className="fav-title" onClick={() => setSelected(t)}>{t.title}</button>
                <span className="num fav-score">{t.rating}</span>
                <span className={`num fav-score${Math.abs((t.rating ?? 0) - (m.rating ?? 0)) <= 1 ? ' agree' : ''}`}>{m.rating}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {lists.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div className="search-filter">
            <span className="label" id="fl-lists">Their lists</span>
            <div className="chips scroll" role="group" aria-labelledby="fl-lists">
              {lists.map((l) => (
                <button key={l.id} type="button" className="chip" onClick={() => setListF(listF === l.id ? 'all' : l.id)} aria-pressed={listF === l.id}>
                  {l.name} <span className="count">{l.items.filter((it) => entries.some((e) => e.id === it.entry_id)).length}</span>
                </button>
              ))}
            </div>
          </div>
          {openList?.description && <p style={{ fontSize: 14, color: 'var(--text-mid)', lineHeight: 1.5, margin: '10px 0 0', maxWidth: '70ch' }}>{openList.description}</p>}
        </div>
      )}

      <section className="card" aria-label="Filters" style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20, padding: 16 }}>
        <div className="search-filter">
          <span className="label" id="fl-hobby">Hobby</span>
          <div className="chips scroll" role="group" aria-labelledby="fl-hobby">
            <button type="button" className="chip" aria-pressed={hobbyF === 'all'} onClick={() => setHobbyF('all')}>All</button>
            {hobbiesPresent.map((h) => <button key={h.id} type="button" className="chip" aria-pressed={hobbyF === h.id} onClick={() => setHobbyF(h.id)} style={accentVar(h.accent)}>{h.pluralLabel}</button>)}
          </div>
        </div>
        <div className="search-filter">
          <span className="label" id="fl-status">Status</span>
          <div className="chips scroll" role="group" aria-labelledby="fl-status">
            {(['all', 'in_progress', 'completed', 'backlog', 'wishlist'] as const).map((st) => (
              <button key={st} type="button" className="chip" aria-pressed={statusF === st} onClick={() => setStatusF(st)} style={st === 'all' ? undefined : accentVar(STATUS_COLORS[st])}>{st === 'all' ? 'Any' : STATUS_LABELS[st]}</button>
            ))}
            <button type="button" className="chip" aria-pressed={commonOnly} onClick={() => setCommonOnly((v) => !v)}>In Common</button>
          </div>
        </div>
        <div className="search-filter">
          <label className="label" htmlFor="fl-sort">Sort</label>
          <select id="fl-sort" className="select select-tool" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="recent">Recent</option>
            <option value="rating">Rating</option>
            <option value="title">Title</option>
          </select>
        </div>
      </section>

      {loading && <p className="muted" style={{ fontSize: 14 }}>Loading…</p>}
      {!loading && display.length === 0 && <div className="empty"><h2 className="empty-title">Nothing matches</h2><p>Try other filters.</p></div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: 12 }}>
        {display.slice(0, paged.shown).map((e) => {
          const hobby = HOBBY_MAP[e.hobby_category]
          const mineRating = myRatingFor(e)
          const have = iHave(e)
          return (
            <div key={e.id} className="entry-card" style={{ ...accentVar(hobby.accent), cursor: 'pointer' }}
              onClick={() => setSelected(e)} role="button" tabIndex={0}
              onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSelected(e) } }}
              aria-label={`View ${e.title}`}>
              <div className="entry-card-cover" style={{ width: 46, height: 68 }}>
                {e.cover_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={e.cover_url} alt="" loading="lazy" decoding="async" />
                  : <span className="ink" aria-hidden="true">{e.title[0]}</span>}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  <span className="entry-card-title" style={{ flex: 1, marginBottom: 0 }}>{e.title}</span>
                  {have
                    ? <span className="tag" style={{ ...accentVar('#d97706'), height: 22, fontSize: 12, flexShrink: 0 }}><Check size={12} aria-hidden="true" /> In Your Log</span>
                    : <button type="button" className="btn btn-sm" onClick={(ev) => { ev.stopPropagation(); add(e) }} aria-label={`Add ${e.title} to your backlog`} style={{ minHeight: 28, padding: '0 8px', fontSize: 13 }}><Plus size={13} aria-hidden="true" /> Add</button>}
                </div>
                <p className="entry-card-line">
                  <span className="status" style={accentVar(STATUS_COLORS[e.status])}>{statusLabelFor(HOBBY_MAP[e.hobby_category], e.status)}</span>
                  {e.rating != null && <span className="ink" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Star size={12} aria-hidden="true" style={{ fill: 'currentColor' }} /> {e.rating}</span>}
                  {mineRating != null && e.rating != null && <span>You {mineRating} · Them {e.rating}</span>}
                </p>
                {review(e) && (
                  <p style={{ fontSize: 13, color: 'var(--text-mid)', lineHeight: 1.5, margin: '6px 0 0', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    &ldquo;{review(e)}&rdquo;
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <ListFooter sentinel={paged.sentinel} shown={paged.shown} total={display.length} done={paged.done} more={paged.more} />
    </div>
  )
}
