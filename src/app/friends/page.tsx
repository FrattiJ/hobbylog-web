'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { UserPlus, Check, X, Users, Undo2, Star } from 'lucide-react'
import Link from 'next/link'
import {
  searchUsers, discoverUsers, sendFriendRequest, listFriends, listIncomingRequests,
  listOutgoingRequests, respondToRequest, removeFriend, cancelFriendRequest,
  getProfile, getFriendsFeed, PROFILE_CHANGED_EVENT,
  type UserRef, type FriendView, type FeedItem,
} from '@/lib/db'
import { HOBBY_MAP, statusLabelFor } from '@/lib/hobbies'
import type { Entry } from '@/types/database'
import FriendLibrary from '@/components/FriendLibrary'
import { useConfirm } from '@/components/ConfirmDialog'
import { accentVar } from '@/components/ui/accent'

function activityVerb(e: Entry): string {
  if (e.status === 'completed') return 'finished'
  if (e.status === 'dropped') return 'dropped'
  if (e.status === 'backlog') return 'added to backlog'
  if (e.status === 'wishlist') return 'wishlisted'
  if (e.hobby_category === 'games') return 'is playing'
  if (e.hobby_category === 'movies' || e.hobby_category === 'tv') return 'is watching'
  if (e.hobby_category === 'books') return 'is reading'
  return 'is working on'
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

function Avatar({ url, name, size = 30 }: { url: string | null; name: string; size?: number }) {
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="" loading="lazy" decoding="async" />
        : (name || 'O')[0].toUpperCase()}
    </span>
  )
}

export default function FriendsPage() {
  const confirm = useConfirm()
  const [selected, setSelected] = useState<{ id: string; username: string; avatar_url: string | null; entryId?: string } | null>(null)
  const [myHandle, setMyHandle] = useState('')

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UserRef[]>([])
  // Who else is on the app, shown before you type. Search alone meant you could
  // only find someone whose handle you'd already been told.
  const [suggested, setSuggested] = useState<UserRef[]>([])
  const [searching, setSearching] = useState(false)
  const [requested, setRequested] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState<string | null>(null)

  const [friends, setFriends] = useState<FriendView[]>([])
  const [incoming, setIncoming] = useState<FriendView[]>([])
  const [outgoing, setOutgoing] = useState<FriendView[]>([])
  const [feed, setFeed] = useState<FeedItem[]>([])
  const seq = useRef(0)

  const load = useCallback(() => {
    listFriends().then(setFriends).catch(() => {})
    listIncomingRequests().then(setIncoming).catch(() => {})
    listOutgoingRequests().then(setOutgoing).catch(() => {})
    getFriendsFeed().then(setFeed).catch(() => {})
    getProfile().then((p) => setMyHandle(p.username ?? '')).catch(() => {})
    discoverUsers().then(setSuggested).catch(() => {})
  }, [])

  useEffect(() => {
    load()
    window.addEventListener(PROFILE_CHANGED_EVENT, load)
    return () => window.removeEventListener(PROFILE_CHANGED_EVENT, load)
  }, [load])

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); setSearching(false); return }
    const s = ++seq.current
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const r = await searchUsers(query.trim())
        if (s === seq.current) { setResults(r); setSearching(false) }
      } catch { if (s === seq.current) setSearching(false) }
    }, 350)
    return () => clearTimeout(t)
  }, [query])

  async function add(u: UserRef) {
    setMsg(null)
    try {
      await sendFriendRequest(u.user_id)
      setRequested((prev) => new Set(prev).add(u.user_id))
      load()
    } catch (e) { setMsg((e as Error).message) }
  }

  async function respond(id: string, accept: boolean) { await respondToRequest(id, accept); load() }
  async function unfriend(id: string, name: string) {
    if (!(await confirm({
      title: `Remove ${name} as a friend?`,
      body: 'You will stop seeing each other\u2019s libraries. You can send a new request later.',
      confirmLabel: 'Remove Friend',
      danger: true,
    }))) return
    await removeFriend(id); load()
  }

  async function unsend(r: FriendView) {
    setMsg(null)
    try {
      await cancelFriendRequest(r.id)
      // Drop it from the just-requested set too, so the ADD button comes back
      // rather than the row staying stuck on PENDING.
      setRequested((prev) => { const next = new Set(prev); next.delete(r.user_id); return next })
      load()
    } catch (e) { setMsg((e as Error).message) }
  }

  const knownIds = new Set<string>([
    ...friends.map((f) => f.user_id),
    ...incoming.map((f) => f.user_id),
    ...outgoing.map((f) => f.user_id),
  ])

  // Empty box: a directory of everyone else, minus anyone already in your
  // network (they have their own section). Two characters in, it becomes search.
  const browsing = query.trim().length >= 2
  const shown = browsing ? results : suggested.filter((u) => !knownIds.has(u.user_id))

  if (selected) {
    return (
      <div className="page medium">
        <FriendLibrary friendId={selected.id} username={selected.username} avatarUrl={selected.avatar_url} initialEntryId={selected.entryId} onBack={() => setSelected(null)} />
      </div>
    )
  }

  const person = (key: string, url: string | null, name: string, actions: React.ReactNode, muted = false) => (
    <li key={key} className="friend-row">
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <Avatar url={url} name={name} />
        <span style={{ fontSize: 15, fontWeight: 500, color: muted ? 'var(--text-mid)' : 'var(--text-hi)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>{actions}</span>
    </li>
  )

  return (
    <div className="page narrow">
      <div className="page-head"><h1 className="page-title">Friends</h1></div>

      {/* Your handle: friends search by this exact username */}
      <section className="card" aria-labelledby="handle-title" style={{ marginBottom: 16 }}>
        <h2 id="handle-title" className="label" style={{ margin: '0 0 4px' }}>Friends find you as</h2>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-hi)' }}>{myHandle || 'No username yet'}</span>
          <Link href="/settings" className="link-btn">Change it in Settings</Link>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Share that name so friends can find you, or browse everyone on Hobbylog below. You only see someone&apos;s library once you are friends.
        </p>
      </section>

      <section className="card" aria-labelledby="find-title" style={{ marginBottom: 16 }}>
        <h2 id="find-title" className="card-title" style={{ marginBottom: 12 }}>Find people</h2>
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by username, or browse below" spellCheck={false}
          aria-label="Search by username, or browse below" autoComplete="off" />
        {msg && <p role="alert" style={{ fontSize: 14, color: 'var(--danger)', margin: '10px 0 0' }}>{msg}</p>}
        <div style={{ marginTop: 12 }}>
          {searching && results.length === 0 && <p className="hint">Searching…</p>}
          {!searching && browsing && results.length === 0 && <p className="hint">No one by that name.</p>}
          {shown.length > 0 && <p className="label" style={{ margin: '4px 0 2px' }}>{browsing ? 'Results' : 'On Hobbylog'}</p>}
          <ul className="friend-list">
            {shown.map((u) => {
              const already = knownIds.has(u.user_id) || requested.has(u.user_id)
              return person(u.user_id, u.avatar_url, u.username, already
                ? <span className="muted small">{friends.some((f) => f.user_id === u.user_id) ? 'Friends' : 'Pending'}</span>
                : <button type="button" className="btn btn-sm" onClick={() => add(u)}><UserPlus size={14} aria-hidden="true" /> Add</button>)
            })}
          </ul>
        </div>
      </section>

      <section className="card" aria-labelledby="friends-title" style={{ marginBottom: 16 }}>
        <h2 id="friends-title" className="card-title" style={{ marginBottom: 12 }}>Your friends <span className="muted num" style={{ fontWeight: 400 }}>{friends.length}</span></h2>

        {incoming.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <p className="label" style={{ margin: '0 0 2px' }}>Friend requests ({incoming.length})</p>
            <ul className="friend-list">
              {incoming.map((r) => person(r.id, r.avatar_url, r.username, (
                <>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => respond(r.id, true)}><Check size={14} aria-hidden="true" /> Accept</button>
                  <button type="button" className="btn btn-sm" onClick={() => respond(r.id, false)}><X size={14} aria-hidden="true" /> Decline</button>
                </>
              )))}
            </ul>
          </div>
        )}

        {friends.length === 0 ? (
          <p className="hint" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Users size={16} aria-hidden="true" /> No friends yet. Search a username above to send a request.</p>
        ) : (
          <ul className="friend-list">
            {friends.map((f) => (
              <li key={f.id} className="friend-row">
                <button type="button" onClick={() => setSelected({ id: f.user_id, username: f.username, avatar_url: f.avatar_url })}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left', font: 'inherit' }}>
                  <Avatar url={f.avatar_url} name={f.username} />
                  <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-hi)' }}>{f.username}</span>
                </button>
                <span style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button type="button" className="btn btn-sm" onClick={() => setSelected({ id: f.user_id, username: f.username, avatar_url: f.avatar_url })}>View Library</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => unfriend(f.id, f.username)}>Remove</button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {outgoing.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <p className="label" style={{ margin: '0 0 2px' }}>Sent requests</p>
            <ul className="friend-list">
              {outgoing.map((r) => person(r.id, r.avatar_url, r.username, (
                <>
                  <span className="muted small">Pending</span>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => unsend(r)} title="Take this request back" aria-label="Take this request back">
                    <Undo2 size={14} aria-hidden="true" /> Unsend
                  </button>
                </>
              ), true))}
            </ul>
          </div>
        )}
      </section>

      {feed.length > 0 && (
        <section className="card" aria-labelledby="feed-title">
          <h2 id="feed-title" className="card-title" style={{ marginBottom: 6 }}>Recent activity</h2>
          <ul className="friend-list">
            {feed.map(({ entry: e, friend: f }) => {
              const hobby = HOBBY_MAP[e.hobby_category]
              return (
                <li key={`${e.id}-${f.user_id}`}>
                  <button type="button" className="feed-item" onClick={() => setSelected({ id: f.user_id, username: f.username, avatar_url: f.avatar_url, entryId: e.id })} style={accentVar(hobby.accent)}>
                    <Avatar url={f.avatar_url} name={f.username} size={34} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 14, color: 'var(--text-mid)', lineHeight: 1.4 }}>
                        <strong style={{ color: 'var(--text-hi)', fontWeight: 600 }}>{f.username}</strong> {activityVerb(e)}
                        <span className="muted"> · {timeAgo(e.updated_at)}</span>
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                        {e.cover_url
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={e.cover_url} alt="" width={26} height={38} style={{ width: 26, height: 38, objectFit: 'cover', flexShrink: 0 }} loading="lazy" decoding="async" />
                          : <span style={{ width: 26, height: 38, background: 'var(--bg-base)', flexShrink: 0 }} />}
                        <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-hi)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title}</span>
                        <span className="muted small" style={{ flexShrink: 0 }}>{statusLabelFor(HOBBY_MAP[e.hobby_category as keyof typeof HOBBY_MAP], e.status)}</span>
                        {e.hobby_category === 'games' && e.status === 'in_progress' && (e.progress_current ?? 0) > 0 && (
                          <span className="muted small" style={{ flexShrink: 0 }}>· {e.progress_current}h</span>
                        )}
                        {e.status === 'completed' && e.rating != null && (
                          <span className="ink small" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}><Star size={12} aria-hidden="true" style={{ fill: 'currentColor' }} /> {e.rating}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
