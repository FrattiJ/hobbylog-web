'use client'

import { useEffect, useState } from 'react'
import { sharedReviewOf } from '@/lib/review'
import { ArrowLeft, Star, Plus, Check, X } from 'lucide-react'
import { getPhotosByEntry, type Photo } from '@/lib/db'
import { HOBBY_MAP, STATUS_COLORS, statusLabelFor } from '@/lib/hobbies'
import { readRecipe } from '@/lib/recipe'
import RecipeView from './RecipeView'
import type { Entry } from '@/types/database'
import type { ChecklistItem } from './ProjectChecklist'
import { formatDay } from '@/lib/format'
import { accentVar } from './ui/accent'
import { EntryFacts } from './entry/CoverPanel'
import type { WebEntry } from '@/lib/entries'

export default function FriendEntryDetail({ entry, username, iHave, myRating, onBack, onAdd }: {
  entry: Entry
  username: string
  iHave: boolean
  myRating: number | null
  onBack: () => void
  onAdd: (e: Entry) => void
}) {
  const hobby = HOBBY_MAP[entry.hobby_category]
  const accent = hobby?.accent ?? '#22c55e'
  const isPercent = !!hobby?.percentBased
  const [photos, setPhotos] = useState<Photo[]>([])
  const [lightbox, setLightbox] = useState<Photo | null>(null)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    let alive = true
    getPhotosByEntry(entry.id).then((p) => { if (alive) setPhotos(p) }).catch(() => { /* photos are optional */ })
    return () => { alive = false }
  }, [entry.id])

  const checklist: ChecklistItem[] = Array.isArray(entry.metadata?.checklist) ? (entry.metadata!.checklist as ChecklistItem[]) : []
  const doneSteps = checklist.filter((i) => i.done).length
  const pct = entry.progress_total ? Math.round(((entry.progress_current ?? 0) / entry.progress_total) * 100) : 0
  const have = iHave || added

  const progressPhotos = photos.filter((p) => p.photo_type === 'progress')
  const completedPhotos = photos.filter((p) => p.photo_type === 'completed')

  function PhotoRow({ items, label }: { items: Photo[]; label: string }) {
    if (items.length === 0) return null
    return (
      <div style={{ marginBottom: 16 }}>
        <p className="label" style={{ margin: '0 0 10px' }}>{label}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
          {items.map((p) => (
            <button key={p.id} type="button" onClick={() => setLightbox(p)} aria-label={p.caption ? `Open photo: ${p.caption}` : 'Open photo'}
              style={{ position: 'relative', aspectRatio: '4/3', padding: 0, background: 'var(--bg-card)', border: '1px solid var(--border-dim)', overflow: 'hidden', cursor: 'pointer' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.caption ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" decoding="async" />
              {p.caption && (
                <span className="ink" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '3px 6px', background: 'rgba(0,0,0,0.7)', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...accentVar('#f0f4f8') }}>{p.caption}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    )
  }

  const writing = hobby?.recipe ? entry.notes?.trim() : sharedReviewOf(entry)

  return (
    <div style={accentVar(accent)}>
      <button type="button" className="link-btn" onClick={onBack} style={{ marginBottom: 20 }}>
        <ArrowLeft size={16} aria-hidden="true" /> {username}
      </button>

      <div className="entry-layout">
        <aside className="entry-side" aria-label="Cover and details">
          <div className="entry-cover tile-frame chamfer">
            {entry.cover_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={entry.cover_url} alt={`Cover of ${entry.title}`} loading="lazy" decoding="async" />
              : <div className="tile-fallback"><span className="ink">{entry.title}</span></div>}
          </div>
          <EntryFacts entry={entry as unknown as WebEntry} />
        </aside>

        <div className="entry-main">
          <header className="entry-head">
            {entry.cover_url && (
              <div className="entry-thumb tile-frame chamfer" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={entry.cover_url} alt="" />
              </div>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <span className="tag">{hobby?.label}</span>
              <h1 className="entry-title">{entry.title}</h1>
              <p className="entry-meta">
                <span className="status" style={accentVar(STATUS_COLORS[entry.status])}>{statusLabelFor(hobby, entry.status)}</span>
                {entry.rating != null && <span className="ink" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Star size={13} aria-hidden="true" style={{ fill: 'currentColor' }} /> {entry.rating}/10</span>}
                {entry.date_completed && <span>Finished {formatDay(entry.date_completed)}</span>}
              </p>
            </div>
          </header>

          <section className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {myRating != null && entry.rating != null && (
              <p style={{ margin: 0, flex: '1 1 200px', fontSize: 15, color: 'var(--text-mid)' }}>
                Head to head: <strong style={{ color: 'var(--text-hi)' }}>you {myRating}</strong>, {username} {entry.rating}
              </p>
            )}
            {have ? (
              <span className="tag" style={{ ...accentVar('#d97706'), height: 32, padding: '0 12px' }}><Check size={14} aria-hidden="true" /> In Your Log</span>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => { setAdded(true); onAdd(entry) }}>
                <Plus size={16} aria-hidden="true" /> Add to My Backlog
              </button>
            )}
          </section>

          {/* Progress / checklist (read-only) */}
          {isPercent && checklist.length > 0 ? (
            <section className="card" aria-labelledby="fe-check">
              <div className="card-head">
                <h2 id="fe-check" className="card-title">Build checklist</h2>
                <span className="muted small">{doneSteps} of {checklist.length} · {pct}%</span>
              </div>
              <div className="bar" aria-hidden="true" style={{ marginBottom: 12 }}><span style={{ width: `${pct}%` }} /></div>
              <ul className="rows">
                {checklist.map((it) => (
                  <li key={it.id} className="row" style={{ background: 'var(--bg-base)', padding: '8px 10px' }}>
                    <span className="tile-check" aria-hidden="true" style={{ position: 'static', width: 20, height: 20, ...(it.done ? { background: 'var(--accent)', borderColor: 'var(--accent)' } : {}) }}>{it.done && <Check size={13} />}</span>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: it.done ? 'var(--text-dim)' : 'var(--text-hi)', textDecoration: it.done ? 'line-through' : 'none' }}>
                      <span className="sr-only">{it.done ? 'Done: ' : 'Not done: '}</span>{it.text}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : hobby?.recipe ? (
            <section className="card"><RecipeView recipe={readRecipe(entry.metadata)} accent={accent} /></section>
          ) : (!isPercent && entry.progress_total ? (
            <section className="card" aria-labelledby="fe-progress">
              <div className="card-head">
                <h2 id="fe-progress" className="card-title">Progress</h2>
                <span className="muted small">{entry.progress_current ?? 0} of {entry.progress_total} · {pct}%</span>
              </div>
              <div className="bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
            </section>
          ) : null)}

          {/* Their review, or a recipe's notes for next time. Running notes
              on anything else stay with their owner. */}
          {writing && (
            <section className="card" aria-labelledby="fe-review">
              <h2 id="fe-review" className="card-title" style={{ marginBottom: 8 }}>{hobby?.recipe ? 'Notes for next time' : `${username}'s review`}</h2>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--text-mid)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{writing}</p>
            </section>
          )}

          {photos.length > 0 && (
            <section className="card" aria-labelledby="fe-photos">
              <h2 id="fe-photos" className="card-title" style={{ marginBottom: 14 }}>Photos</h2>
              <PhotoRow items={progressPhotos} label="Progress" />
              <PhotoRow items={completedPhotos} label="Completed" />
            </section>
          )}
        </div>
      </div>

      {lightbox && (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setLightbox(null) }} role="dialog" aria-modal="true" aria-label={lightbox.caption || 'Photo'}>
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" onClick={() => setLightbox(null)} style={{ position: 'absolute', top: 16, right: 16 }}><X size={20} aria-hidden="true" /></button>
          <div style={{ maxWidth: 800, width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.url} alt={lightbox.caption ?? ''} style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain' }} loading="lazy" decoding="async" />
            {lightbox.caption && <p style={{ fontSize: 14, color: 'var(--text-mid)', textAlign: 'center', margin: 0 }}>{lightbox.caption}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
