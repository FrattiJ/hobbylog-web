'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { UserPlus, Check, X, Undo2, Star, Link2, Share2, Users } from 'lucide-react'
import {
  searchUsers, friendSuggestions, sendFriendRequest, listFriends, listIncomingRequests,
  listOutgoingRequests, respondToRequest, removeFriend, cancelFriendRequest,
  getProfile, getFriendsFeed, getFriendEntries, getAllEntries, getInviteCode, resetInviteCode, PROFILE_CHANGED_EVENT,
  type UserRef, type FriendView, type FeedItem, type Suggestion,
} from '@/lib/db'
import { HOBBY_MAP } from '@/lib/hobbies'
import { formatDay, todayIso } from '@/lib/format'
import { reviewOf } from '@/lib/review'
import { tasteMatch, type TasteMatch } from '@/lib/social'
import { oneOf, useUrlParams } from '@/lib/urlState'
import type { Entry } from '@/types/database'
import FriendLibrary from '@/components/FriendLibrary'
import { useConfirm } from '@/components/ConfirmDialog'
import { useToast } from '@/components/Toast'
import { accentVar } from '@/components/ui/accent'

type Tab = 'feed' | 'friends' | 'find'
const TABS: Tab[] = ['feed', 'friends', 'find']

// The feed is what friends did with things: finished, started, dropped. A
// backlog or wishlist addition is housekeeping, not news.
const NEWS = new Set(['completed', 'in_progress', 'dropped'])

function activityVerb(e: Entry): string {
  if (e.status === 'completed') return HOBBY_MAP[e.hobby_category]?.recipe ? 'made' : 'finished'
  if (e.status === 'dropped') return 'dropped'
  if (e.hobby_category === 'games') return 'started playing'
  if (e.hobby_category === 'movies' || e.hobby_category === 'tv') return 'started watching'
  if (e.hobby_category === 'books') return 'started reading'
  return 'started'
}

// When it happened: the finish or start date where there is one, since an
// entry's last edit can be a progress log months after it started.
function when(e: Entry): string {
  const day = e.status === 'completed' ? e.date_completed : e.status === 'in_progress' ? e.date_started : null
  if (!day) return timeAgo(e.updated_at)
  const days = Math.round((Date.parse(todayIso()) - Date.parse(day)) / 86400000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days}d ago`
  return formatDay(day)
}

function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = s / 60; if (m < 60) return `${Math.floor(m)}m ago`
  const h = m / 60; if (h < 24) return `${Math.floor(h)}h ago`
  const d = h / 24; if (d < 7) return `${Math.floor(d)}d ago`
  const w = d / 7; if (w < 5) return `${Math.floor(w)}w ago`
  return new Date(iso).toLocaleDateString()
}

function Avatar({ url, name, size = 36 }: { url: string | null; name: string; size?: number }) {
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="" loading="lazy" decoding="async" />
        : (name || '?')[0].toUpperCase()}
    </span>
  )
}

function matchLine(m: TasteMatch | undefined): string {
  if (!m) return 'Working out your taste match…'
  if (m.pct != null) return `${m.pct}% taste match · ${m.inCommon} in common`
  return m.inCommon > 0 ? `${m.inCommon} in common · rate 3 of the same to see a match` : 'Nothing in common yet'
}

function FriendsInner() {
  const confirm = useConfirm()
  const { success, error: toastError } = useToast()
  const params = useSearchParams()
  const [tab, setTab] = useState<Tab>(() => oneOf(params.get('tab'), TABS) ?? 'feed')
  useUrlParams({ tab: tab === 'feed' ? null : tab })
  const [selected, setSelected] = useState<{ id: string; username: string; avatar_url: string | null; entryId?: string } | null>(null)

  const [myHandle, setMyHandle] = useState('')
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [friends, setFriends] = useState<FriendView[]>([])
  const [incoming, setIncoming] = useState<FriendView[]>([])
  const [outgoing, setOutgoing] = useState<FriendView[]>([])
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [matches, setMatches] = useState<Map<string, TasteMatch>>(new Map())
  const [loaded, setLoaded] = useState(false)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UserRef[]>([])
  const [searching, setSearching] = useState(false)
  const [requested, setRequested] = useState<Set<string>>(new Set())
  const seq = useRef(0)

  const load = useCallback(() => {
    Promise.all([
      listFriends().then(setFriends),
      listIncomingRequests().then(setIncoming),
      listOutgoingRequests().then(setOutgoing),
      getFriendsFeed().then(setFeed),
    ]).catch(() => {}).finally(() => setLoaded(true))
    friendSuggestions().then(setSuggestions).catch(() => {})
    getProfile().then((p) => setMyHandle(p.username ?? '')).catch(() => {})
    getInviteCode().then(setInviteCode).catch(() => {})
  }, [])

  useEffect(() => {
    load()
    window.addEventListener(PROFILE_CHANGED_EVENT, load)
    return () => window.removeEventListener(PROFILE_CHANGED_EVENT, load)
  }, [load])

  // Taste match needs both libraries; friends lists are short, so one read each.
  useEffect(() => {
    if (friends.length === 0) return
    let alive = true
    getAllEntries().then(async (mine) => {
      const pairs = await Promise.all(friends.map(async (f) => [f.user_id, tasteMatch(mine, await getFriendEntries(f.user_id))] as const))
      if (alive) setMatches(new Map(pairs))
    }).catch(() => {})
    return () => { alive = false }
  }, [friends])

  // Three letters before anything is asked: the search finds people, it does not list them.
  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); setSearching(false); return }
    const s = ++seq.current
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const r = await searchUsers(query.trim())
        if (s === seq.current) { setResults(r); setSearching(false) }
      } catch { if (s === seq.current) setSearching(false) }
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  const inviteUrl = inviteCode && typeof window !== 'undefined' ? `${window.location.origin}/friends?invite=${inviteCode}` : ''

  async function copyInvite() {
    if (!inviteUrl) return
    try { await navigator.clipboard.writeText(inviteUrl); success('Invite link copied') }
    catch { toastError('Could not copy. Select the link and copy it yourself.') }
  }
  async function newInvite() {
    if (!(await confirm({
      title: 'Make a new invite link?',
      body: 'Your current link stops working, so anyone it was forwarded to can no longer use it. Friends you already have stay friends.',
      confirmLabel: 'Make New Link',
    }))) return
    try { setInviteCode(await resetInviteCode()); success('New invite link ready') }
    catch { toastError('Could not make a new link. Try again.') }
  }
  async function shareInvite() {
    if (!inviteUrl) return
    try { await navigator.share({ title: 'Join me on Hobbylog', text: 'Track what you play, watch, read and make, and see what I am into.', url: inviteUrl }) }
    catch { /* closing the share sheet is not an error */ }
  }

  async function add(u: UserRef) {
    try { await sendFriendRequest(u.user_id); setRequested((p) => new Set(p).add(u.user_id)); load() }
    catch (e) { toastError((e as Error).message) }
  }
  async function respond(id: string, accept: boolean) { await respondToRequest(id, accept); load() }
  async function unfriend(f: FriendView) {
    if (!(await confirm({
      title: `Remove ${f.username} as a friend?`,
      body: 'You stop seeing each other\u2019s libraries and activity. You can send a new request later.',
      confirmLabel: 'Remove Friend',
      danger: true,
    }))) return
    await removeFriend(f.id); load()
  }
  async function unsend(r: FriendView) {
    try {
      await cancelFriendRequest(r.id)
      setRequested((p) => { const n = new Set(p); n.delete(r.user_id); return n })
      load()
    } catch (e) { toastError((e as Error).message) }
  }

  const knownIds = useMemo(() => new Set([...friends, ...incoming, ...outgoing].map((f) => f.user_id)), [friends, incoming, outgoing])
  const news = feed.filter(({ entry }) => NEWS.has(entry.status))
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  if (selected) {
    return (
      <div className="page medium">
        <FriendLibrary friendId={selected.id} username={selected.username} avatarUrl={selected.avatar_url} initialEntryId={selected.entryId} onBack={() => setSelected(null)} />
      </div>
    )
  }

  const open = (f: { user_id: string; username: string; avatar_url: string | null }, entryId?: string) =>
    setSelected({ id: f.user_id, username: f.username, avatar_url: f.avatar_url, entryId })

  const relation = (u: UserRef) => {
    if (friends.some((f) => f.user_id === u.user_id)) return <span className="muted small">Friends</span>
    if (knownIds.has(u.user_id) || requested.has(u.user_id)) return <span className="muted small">Requested</span>
    return <button type="button" className="btn btn-sm" onClick={() => add(u)}><UserPlus size={14} aria-hidden="true" /> Add</button>
  }

  const inviteCard = (
    <section className="card invite-card" aria-labelledby="invite-title">
      <h2 id="invite-title" className="card-title">Invite a friend</h2>
      <p className="hint" style={{ margin: '4px 0 12px' }}>
        Send your link to anyone. When they open it and sign in, or sign up first, you are friends straight away.
      </p>
      <div className="invite-link">
        <input className="input" readOnly value={inviteUrl || 'Making your link…'} aria-label="Your invite link" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn" onClick={copyInvite} disabled={!inviteUrl}><Link2 size={16} aria-hidden="true" /> Copy</button>
        {canShare && <button type="button" className="btn btn-primary" onClick={shareInvite} disabled={!inviteUrl}><Share2 size={16} aria-hidden="true" /> Share</button>}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>
        {myHandle && <>Friends can also search for you as <strong style={{ color: 'var(--text-hi)' }}>{myHandle}</strong>. </>}
        Shared it too widely? <button type="button" className="link-btn" onClick={newInvite} disabled={!inviteUrl}>Make a new link</button>
      </p>
    </section>
  )

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1 className="page-title">Friends</h1>
        <div className="page-actions">
          <button type="button" className="btn" onClick={() => setTab('find')}><UserPlus size={16} aria-hidden="true" /> Find Friends</button>
        </div>
      </div>

      {incoming.length > 0 && (
        <section className="card" aria-labelledby="req-title" style={{ marginBottom: 20 }}>
          <h2 id="req-title" className="card-title" style={{ marginBottom: 8 }}>
            {incoming.length === 1 ? '1 friend request' : `${incoming.length} friend requests`}
          </h2>
          <ul className="friend-list">
            {incoming.map((r) => (
              <li key={r.id} className="friend-row">
                <span className="friend-who"><Avatar url={r.avatar_url} name={r.username} /><span className="friend-name">{r.username}</span></span>
                <span className="friend-actions">
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => respond(r.id, true)}><Check size={14} aria-hidden="true" /> Accept</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => respond(r.id, false)}><X size={14} aria-hidden="true" /> Decline</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="tabs" role="tablist" aria-label="Friends">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" className="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t === 'feed' ? 'Feed' : t === 'friends' ? <>Friends <span className="count">{friends.length}</span></> : 'Find People'}
          </button>
        ))}
      </div>

      {tab === 'feed' && (
        loaded && news.length === 0 ? (
          <div className="empty">
            <h2 className="empty-title">{friends.length ? 'Quiet so far' : 'Your feed fills up with friends'}</h2>
            <p>{friends.length
              ? 'When friends finish, start or drop something, it shows here with their rating and review.'
              : 'See what friends finish, how they rated it and what they thought. Invite someone to get started.'}</p>
            {!friends.length && <div className="empty-actions"><button type="button" className="btn btn-primary" onClick={() => setTab('find')}><UserPlus size={16} aria-hidden="true" /> Invite a Friend</button></div>}
          </div>
        ) : (
          <ul className="feed">
            {news.map(({ entry: e, friend: f }) => {
              const hobby = HOBBY_MAP[e.hobby_category]
              const review = e.status === 'completed' ? reviewOf(e) : ''
              return (
                <li key={`${e.id}-${f.user_id}`} className="feed-post" style={accentVar(hobby?.accent ?? '#a577f2')}>
                  <div className="feed-head">
                    <button type="button" className="feed-who" onClick={() => open(f)}>
                      <Avatar url={f.avatar_url} name={f.username} size={32} />
                      <span><strong>{f.username}</strong> {activityVerb(e)}</span>
                    </button>
                    <span className="muted small">{when(e)}</span>
                  </div>
                  <button type="button" className="feed-body" onClick={() => open(f, e.id)}>
                    <span className="feed-cover">
                      {e.cover_url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={e.cover_url} alt="" loading="lazy" decoding="async" />
                        : <span className="ink">{e.title.slice(0, 1)}</span>}
                    </span>
                    <span className="feed-text">
                      <span className="feed-title">{e.title}</span>
                      <span className="feed-meta">
                        <span className="tag">{hobby?.label ?? e.hobby_category}</span>
                        {e.status === 'completed' && e.rating != null && (
                          <span className="feed-rating"><Star size={13} aria-hidden="true" /> <span className="num">{e.rating}<span className="muted">/10</span></span></span>
                        )}
                      </span>
                      {review && <span className="review-quote">{review}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )
      )}

      {tab === 'friends' && (
        <>
          {friends.length === 0 ? (
            <div className="empty">
              <h2 className="empty-title">No friends yet</h2>
              <p>Invite someone with your link, or search for them by name.</p>
              <div className="empty-actions"><button type="button" className="btn btn-primary" onClick={() => setTab('find')}><UserPlus size={16} aria-hidden="true" /> Find Friends</button></div>
            </div>
          ) : (
            <ul className="friend-cards">
              {friends.map((f) => (
                <li key={f.id} className="friend-card">
                  <button type="button" className="friend-open" onClick={() => open(f)}>
                    <Avatar url={f.avatar_url} name={f.username} size={44} />
                    <span style={{ minWidth: 0 }}>
                      <span className="friend-name">{f.username}</span>
                      <span className="friend-sub">{matchLine(matches.get(f.user_id))}</span>
                    </span>
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => unfriend(f)}>Remove</button>
                </li>
              ))}
            </ul>
          )}
          {outgoing.length > 0 && (
            <section style={{ marginTop: 28 }} aria-labelledby="sent-title">
              <h2 id="sent-title" className="section-title" style={{ marginBottom: 8 }}>Waiting on them</h2>
              <ul className="friend-list">
                {outgoing.map((r) => (
                  <li key={r.id} className="friend-row">
                    <span className="friend-who"><Avatar url={r.avatar_url} name={r.username} /><span className="friend-name muted">{r.username}</span></span>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => unsend(r)}><Undo2 size={14} aria-hidden="true" /> Take Back</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {tab === 'find' && (
        <div className="find-people">
          {inviteCard}

          <section className="card" aria-labelledby="search-title">
            <h2 id="search-title" className="card-title" style={{ marginBottom: 10 }}>Search by name</h2>
            <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="At least 3 letters of their username"
              aria-label="Search by username" autoComplete="off" spellCheck={false} />
            <div aria-live="polite">
              {query.trim().length > 0 && query.trim().length < 3 && <p className="hint" style={{ marginTop: 10 }}>Keep typing: 3 letters or more.</p>}
              {searching && results.length === 0 && <p className="hint" style={{ marginTop: 10 }}>Searching…</p>}
              {!searching && query.trim().length >= 3 && results.length === 0 && <p className="hint" style={{ marginTop: 10 }}>No one by that name. Send them your invite link instead.</p>}
            </div>
            {results.length > 0 && (
              <ul className="friend-list" style={{ marginTop: 8 }}>
                {results.map((u) => (
                  <li key={u.user_id} className="friend-row">
                    <span className="friend-who"><Avatar url={u.avatar_url} name={u.username} /><span className="friend-name">{u.username}</span></span>
                    {relation(u)}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card" aria-labelledby="sugg-title">
            <h2 id="sugg-title" className="card-title" style={{ marginBottom: 4 }}>Friends of your friends</h2>
            {suggestions.length === 0 ? (
              <p className="hint" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={16} aria-hidden="true" /> {friends.length ? 'No one new through your friends right now.' : 'People your friends know show up here once you have friends.'}
              </p>
            ) : (
              <ul className="friend-list">
                {suggestions.map((u) => (
                  <li key={u.user_id} className="friend-row">
                    <span className="friend-who">
                      <Avatar url={u.avatar_url} name={u.username} />
                      <span style={{ minWidth: 0 }}>
                        <span className="friend-name">{u.username}</span>
                        <span className="friend-sub">{u.mutual === 1 ? '1 mutual friend' : `${u.mutual} mutual friends`}</span>
                      </span>
                    </span>
                    {relation(u)}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

export default function FriendsPage() {
  return (
    <Suspense fallback={<div className="page narrow" />}>
      <FriendsInner />
    </Suspense>
  )
}
