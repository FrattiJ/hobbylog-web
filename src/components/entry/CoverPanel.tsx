'use client'

import { useRef, useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { updateEntry, type WebEntry } from '@/lib/entries'
import { searchCatalog, searchTypeFor, type CatalogHit } from '@/lib/search'
import { compressImage } from '@/lib/image'
import { statusLabelFor, type HobbyConfig } from '@/lib/hobbies'
import type { CommunityStats } from '@/lib/db'
import { useToast } from '../Toast'

const META_KEYS = ['genres', 'platforms', 'author', 'narrator', 'publisher', 'rating', 'release_year', 'director', 'studios', 'developers', 'publishers', 'networks', 'creator', 'streaming'] as const

/** The cover, and the way to change it. Saves the moment a cover is chosen. */
export function CoverArt({ entry, coverUrl, onCoverChanged }: {
  entry: WebEntry
  coverUrl: string
  onCoverChanged: (url: string) => void
}) {
  const { error: toastError } = useToast()
  const [editing, setEditing] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const [results, setResults] = useState<CatalogHit[]>([])
  const [searching, setSearching] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // Books added via manga search use AniList; everything else its normal source.
  const isManga = entry.hobby_category === 'books' && entry.book_subtype === 'manga'
  const searchType = isManga ? 'manga' : searchTypeFor(entry.hobby_category)

  async function saveCover(url: string) {
    try {
      await updateEntry(entry.id, { cover_url: url || null })
      onCoverChanged(url); setEditing(false); setResults([])
    } catch {
      toastError('Could not update the cover. Try again.')
    }
  }

  async function findCovers() {
    if (!searchType) return
    setSearching(true)
    try { setResults((await searchCatalog(searchType, entry.title)).filter((h) => h.cover_url)) }
    catch { toastError('Could not reach the catalog. Try again.') }
    setSearching(false)
  }

  return (
    <div>
      <div className="entry-cover tile-frame chamfer">
        {coverUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={coverUrl} alt={`Cover of ${entry.title}`} loading="lazy" decoding="async" />
          : <div className="tile-fallback"><span className="ink">{entry.title}</span></div>}
      </div>
      {editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          <input autoFocus className="input input-sm" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="Paste an image link" aria-label="Paste an image link" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => saveCover(urlInput.trim())}>Save</button>
            <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>Upload</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setEditing(false); setResults([]) }}>Cancel</button>
          </div>
          {searchType && (
            <button type="button" className="btn btn-sm" onClick={findCovers} disabled={searching}>{searching ? 'Searching…' : 'Find Covers'}</button>
          )}
          {results.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
              {results.map((r) => (
                <button key={`${r.external_source}-${r.external_id}`} type="button" onClick={() => saveCover(r.cover_url!)} aria-label={`Use the cover from ${r.title}`}
                  style={{ padding: 0, border: '1px solid var(--border-dim)', background: 'var(--bg-base)', cursor: 'pointer', aspectRatio: '2 / 3', overflow: 'hidden' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.cover_url!} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try { await saveCover(await compressImage(f, 600)) } catch { toastError('Could not read that image.') }
              if (fileRef.current) fileRef.current.value = ''
            }} />
        </div>
      ) : (
        <button type="button" className="btn btn-sm btn-block" style={{ marginTop: 10 }} onClick={() => { setUrlInput(entry.cover_url ?? ''); setEditing(true) }}>
          <ImageIcon size={14} aria-hidden="true" /> {coverUrl ? 'Change Cover' : 'Set a Cover'}
        </button>
      )}
    </div>
  )
}

/** What the catalog says about it: genres, author, platforms and the rest. */
export function EntryFacts({ entry }: { entry: WebEntry }) {
  const shown = (k: string, v: unknown) => (typeof v === 'number' && k === 'rating' ? `${v.toFixed(1)}/10` : Array.isArray(v) ? v.filter(Boolean).join(', ') : v == null ? '' : String(v))
  const rows = META_KEYS.map((k) => [k, shown(k, entry.metadata?.[k])] as const).filter(([, v]) => v !== '')
  if (rows.length === 0) return null
  return (
    <section className="card" aria-label="Details">
      <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="label" style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</dt>
            <dd style={{ margin: '2px 0 0', fontSize: 14, lineHeight: 1.45, color: 'var(--text-hi)' }}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/**
 * What other people on the site are doing with the same title. Counts only,
 * never names, and nothing from entries marked private.
 */
export function Community({ stats, hobby, rating }: { stats: CommunityStats | null; hobby: HobbyConfig | undefined; rating: number | null }) {
  if (!stats) return null
  const diff = rating != null && stats.avg_rating != null ? Math.round((rating - stats.avg_rating) * 10) / 10 : null
  const figures: Array<{ value: string; label: string }> = []
  if (stats.tracking > 0) figures.push({ value: stats.tracking.toLocaleString(), label: stats.tracking === 1 ? 'other person tracks this' : 'others track this' })
  if (stats.completed > 0) figures.push({ value: stats.completed.toLocaleString(), label: `${statusLabelFor(hobby, 'completed').toLowerCase()} it` })
  if (stats.in_progress > 0) figures.push({ value: stats.in_progress.toLocaleString(), label: stats.in_progress === 1 ? 'is on it now' : 'are on it now' })
  if (stats.avg_rating != null && stats.rating_count > 0) figures.push({ value: `${stats.avg_rating}`, label: `average from ${stats.rating_count} ${stats.rating_count === 1 ? 'rating' : 'ratings'}` })
  if (figures.length === 0) return null
  return (
    <section className="card" aria-labelledby="crowd-title">
      <h2 id="crowd-title" className="label" style={{ margin: '0 0 10px', fontSize: 13 }}>On Hobbylog</h2>
      <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {figures.map((f) => (
          <div key={f.label} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <dt style={{ order: 2, fontSize: 14, color: 'var(--text-mid)' }}>{f.label}</dt>
            <dd className="num" style={{ order: 1, margin: 0, fontSize: 18, color: 'var(--text-hi)' }}>{f.value}</dd>
          </div>
        ))}
      </dl>
      {diff != null && (
        <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--text-mid)' }}>
          {diff === 0 ? 'Your rating matches the average.' : `You rated it ${Math.abs(diff)} ${diff > 0 ? 'higher' : 'lower'} than the average.`}
        </p>
      )}
    </section>
  )
}
