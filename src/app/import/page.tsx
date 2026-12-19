'use client'

import { useEffect, useRef, useState } from 'react'
import { accentVar } from '@/components/ui/accent'
import { Upload } from 'lucide-react'
import { getAllEntries, bulkInsertEntries, getProfile, linkSteam, unlinkSteam, setSteamPrefs } from '@/lib/db'
import { backfillCovers } from '@/lib/entries'
import { syncSteamPlaytime, importSteamLibrary } from '@/lib/steam'
import {
  parseMAL, parseLetterboxd, parseGoodreads, enrichMALWithJikan, type PreviewEntry,
} from '@/lib/importParsers'

const STEAM_CYAN = '#099bbe'

const STEAM_ERRORS: Record<string, string> = {
  verify: 'Steam sign-in could not be verified. Please try again.',
  noid: 'Steam did not return an account id. Please try again.',
  network: 'Could not reach Steam. Please try again in a moment.',
}

type ImportTab = 'mal' | 'letterboxd' | 'goodreads' | 'steam'

const TABS: { id: ImportTab; label: string; accent: string; accept?: string; hint?: string; blurb: string }[] = [
  { id: 'steam', label: 'Steam', accent: STEAM_CYAN, blurb: 'Your game library + playtime, one click' },
  { id: 'mal', label: 'MyAnimeList', accent: '#2e51a2', accept: '.xml', blurb: 'Anime → TV Shows, manga → Books',
    hint: 'Export from MyAnimeList → Account → Export Data → Export Anime/Manga List, then unzip it. Imports anime as TV Shows and manga as Books.' },
  { id: 'goodreads', label: 'Goodreads', accent: '#d97706', accept: '.csv', blurb: 'Your books across every shelf',
    hint: 'Export from Goodreads → My Books → Import and Export → Export Library. Imports all shelves (to-read, reading, read).' },
  { id: 'letterboxd', label: 'Letterboxd', accent: '#00c030', accept: '.csv', blurb: 'Your films + ratings',
    hint: 'Export from Letterboxd → Settings → Import & Export → Export Your Data. Upload watchlist.csv (→ Backlog), ratings.csv, or diary.csv (→ Completed).' },
]

export default function ImportPage() {
  // Service-file importer state
  const [tab, setTab] = useState<ImportTab>('steam')
  const [stage, setStage] = useState<'idle' | 'parsed' | 'importing' | 'done'>('idle')
  const [preview, setPreview] = useState<PreviewEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null)
  const [progress, setProgress] = useState(0)
  const [enrich, setEnrich] = useState(true)
  const [enrichStatus, setEnrichStatus] = useState<{ current: number; total: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Steam state
  const [steamId, setSteamId] = useState<string | null>(null)
  const [steamPersona, setSteamPersona] = useState<string | null>(null)
  const [steamBusy, setSteamBusy] = useState(false)
  const [steamMsg, setSteamMsg] = useState<string | null>(null)
  const [steamProgress, setSteamProgress] = useState<{ done: number; total: number } | null>(null)
  const [steamSyncPref, setSteamSyncPref] = useState(true)
  const [steamImportPref, setSteamImportPref] = useState(false)

  // Cover-backfill state
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [coverProgress, setCoverProgress] = useState<{ done: number; total: number } | null>(null)

  useEffect(() => {
    getProfile().then((p) => { setSteamId(p.steam_id); setSteamPersona(p.steam_persona); setSteamSyncPref(p.steam_sync_playtime); setSteamImportPref(p.steam_auto_import) }).catch(() => {})
    // Handle the redirect back from "Sign in through Steam".
    const q = new URLSearchParams(window.location.search)
    const linked = q.get('steam_linked')
    const err = q.get('steam_error')
    if (linked && /^\d{17}$/.test(linked)) {
      const persona = q.get('steam_name')
      setTab('steam')
      linkSteam(linked, persona).then(() => {
        setSteamId(linked); setSteamPersona(persona)
        setSteamMsg(`Steam connected${persona ? ` as ${persona}` : ''}. Sync your playtime below.`)
      })
    } else if (err) {
      setTab('steam'); setSteamMsg(STEAM_ERRORS[err] ?? 'Steam sign-in failed. Please try again.')
    }
    if (linked || err) window.history.replaceState(null, '', '/import')
  }, [])

  const active = TABS.find((t) => t.id === tab)!

  function reset() {
    setStage('idle'); setPreview([]); setError(null); setResult(null); setProgress(0); setEnrichStatus(null)
    if (fileRef.current) fileRef.current.value = ''
  }
  function switchTab(t: ImportTab) { setTab(t); reset() }

  async function handleFile(file: File) {
    setError(null)
    try {
      const text = await file.text()
      let parsed: PreviewEntry[] = []
      if (tab === 'mal') parsed = parseMAL(text)
      if (tab === 'letterboxd') parsed = parseLetterboxd(text)
      if (tab === 'goodreads') parsed = parseGoodreads(text)
      if (!parsed.length) { setError('No entries found — check the file format.'); return }
      setPreview(parsed); setStage('parsed')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file.')
    }
  }

  async function handleImport() {
    setStage('importing'); setProgress(0)
    const existing = await getAllEntries()
    const seen = new Set(existing.map((e) => `${e.hobby_category}::${e.title.toLowerCase()}`))
    let toInsert = preview.filter((e) => !seen.has(`${e.hobby_category}::${e.title.toLowerCase()}`))
    const skipped = preview.length - toInsert.length
    if (tab === 'mal' && enrich) {
      toInsert = await enrichMALWithJikan(toInsert, (current, total) => setEnrichStatus({ current, total }))
      setEnrichStatus(null)
    }
    const imported = await bulkInsertEntries(toInsert, (n) => setProgress(Math.round((n / Math.max(1, toInsert.length)) * 100)))
    setResult({ imported, skipped }); setStage('done')
  }

  async function toggleSyncPref(v: boolean) { setSteamSyncPref(v); try { await setSteamPrefs({ sync_playtime: v }) } catch { setSteamSyncPref(!v) } }
  async function toggleImportPref(v: boolean) { setSteamImportPref(v); try { await setSteamPrefs({ auto_import: v }) } catch { setSteamImportPref(!v) } }

  function connectSteam() { window.location.href = '/api/steam/login' }
  async function disconnectSteam() {
    await unlinkSteam(); setSteamId(null); setSteamPersona(null); setSteamMsg('Steam disconnected.')
  }
  async function runSteamSync() {
    if (!steamId) return
    setSteamBusy(true); setSteamMsg(null)
    try {
      const n = await syncSteamPlaytime(steamId)
      setSteamMsg(n > 0 ? `Updated playtime on ${n} game${n === 1 ? '' : 's'}.` : 'Everything already up to date.')
    } catch (e) { setSteamMsg((e as Error).message) }
    setSteamBusy(false)
  }
  async function runSteamImport() {
    if (!steamId) return
    setSteamBusy(true); setSteamMsg(null); setSteamProgress({ done: 0, total: 0 })
    try {
      const n = await importSteamLibrary(steamId, (done, total) => setSteamProgress({ done, total }))
      setSteamMsg(n > 0 ? `Imported ${n} new game${n === 1 ? '' : 's'} from Steam.` : 'No new games — your Steam library is already here.')
    } catch (e) { setSteamMsg((e as Error).message) }
    setSteamProgress(null); setSteamBusy(false)
  }

  async function runBackfill() {
    setBusy(true); setNote(null); setCoverProgress({ done: 0, total: 0 })
    try {
      const n = await backfillCovers((done, total) => setCoverProgress({ done, total }))
      setNote(n > 0 ? `Fetched artwork for ${n} entr${n === 1 ? 'y' : 'ies'}.` : 'No missing covers found (or no matches).')
    } catch (e) { setNote(`Backfill failed: ${(e as Error).message}`) }
    setCoverProgress(null); setBusy(false)
  }

  const byCat = preview.reduce<Record<string, number>>((acc, e) => { acc[e.hobby_category] = (acc[e.hobby_category] ?? 0) + 1; return acc }, {})
  const pct = enrichStatus ? Math.round((enrichStatus.current / enrichStatus.total) * 100) : progress

  return (
    <div className="page narrow">
      <div className="page-head">
        <div>
          <h1 className="page-title">Import</h1>
          <p className="page-sub">Bring an existing list in, or link Steam.</p>
        </div>
      </div>

      {/* Source picker */}
      <div role="tablist" aria-label="Import from" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 20 }}>
        {TABS.map((t) => {
          const on = tab === t.id
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} className="chip" onClick={() => switchTab(t.id)}
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '12px 14px', minHeight: 0, whiteSpace: 'normal', textAlign: 'left', ...accentVar(t.accent) }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{t.label}</span>
              <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-dim)', lineHeight: 1.4 }}>{t.blurb}</span>
            </button>
          )
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...accentVar(active.accent) }}>
        {/* ── Steam tab ── */}
        {tab === 'steam' && (
          <section className="card" aria-label="Steam">
            {steamId ? (
              <>
                <p className="status" style={{ fontSize: 15, color: 'var(--text-hi)', ...accentVar('#22c55e') }}>Connected{steamPersona ? ` as ${steamPersona}` : ''}</p>
                <p className="hint" style={{ margin: '2px 0 16px' }}>SteamID {steamId}</p>
                {/* Persisted prefs: these control the Sync Steam button on the Games page. */}
                <fieldset className="card" style={{ background: 'var(--bg-base)', margin: '0 0 16px', padding: 14 }}>
                  <legend className="label" style={{ padding: '0 6px' }}>What the sync button does</legend>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', marginBottom: 12 }}>
                    <input type="checkbox" checked={steamSyncPref} onChange={(e) => toggleSyncPref(e.target.checked)} style={{ accentColor: 'var(--brand)', width: 18, height: 18, marginTop: 1, flexShrink: 0 }} />
                    <span>
                      <span style={{ display: 'block', fontSize: 15, color: 'var(--text-hi)' }}>Keep playtimes in sync</span>
                      <span className="hint" style={{ display: 'block', marginTop: 2 }}>Updates hours on games you already track. Adds nothing new.</span>
                    </span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                    <input type="checkbox" checked={steamImportPref} onChange={(e) => toggleImportPref(e.target.checked)} style={{ accentColor: 'var(--brand)', width: 18, height: 18, marginTop: 1, flexShrink: 0 }} />
                    <span>
                      <span style={{ display: 'block', fontSize: 15, color: 'var(--text-hi)' }}>Import new purchases on their own</span>
                      <span className="hint" style={{ display: 'block', marginTop: 2 }}>Adds Steam games you do not track yet. Played ones go to In Progress, the rest to Backlog.</span>
                    </span>
                  </label>
                </fieldset>

                <p className="label" style={{ margin: '0 0 8px' }}>Or run once now</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                  <button type="button" className="btn btn-primary" onClick={runSteamSync} disabled={steamBusy}>Sync Playtime</button>
                  <button type="button" className="btn" onClick={runSteamImport} disabled={steamBusy}>Import Full Library</button>
                </div>
                <button type="button" className="btn btn-ghost" onClick={disconnectSteam} disabled={steamBusy}>Disconnect Steam</button>
              </>
            ) : (
              <>
                <p style={{ fontSize: 15, color: 'var(--text-mid)', margin: '0 0 6px', lineHeight: 1.6 }}>
                  Link your Steam account to pull in your library and keep game playtime in sync. One click, no setup.
                </p>
                <p className="hint" style={{ marginBottom: 16 }}>
                  Your Steam <strong style={{ color: 'var(--text-mid)' }}>Game Details</strong> privacy must be Public (Profile, Edit Profile, Privacy Settings) for playtime to be readable.
                </p>
                <button type="button" className="btn btn-primary" onClick={connectSteam}>Connect Steam</button>
              </>
            )}
            {steamProgress && <p className="muted small num" role="status" style={{ marginTop: 12 }}>{steamProgress.done} of {steamProgress.total}…</p>}
            {steamMsg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: '12px 0 0', lineHeight: 1.6 }}>{steamMsg}</p>}
          </section>
        )}

        {/* ── File upload ── */}
        {tab !== 'steam' && stage === 'idle' && (
          <section className="card" aria-label={`Import from ${active.label}`}>
            <p style={{ fontSize: 15, color: 'var(--text-mid)', lineHeight: 1.6, margin: '0 0 16px' }}>{active.hint}</p>
            {tab === 'mal' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 16, fontSize: 14, color: 'var(--text-mid)' }}>
                <input type="checkbox" checked={enrich} onChange={(e) => setEnrich(e.target.checked)} style={{ accentColor: 'var(--brand)', width: 18, height: 18 }} />
                Fetch cover art from MyAnimeList (slower)
              </label>
            )}
            <input ref={fileRef} type="file" accept={active.accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
            <button type="button" className="btn btn-block" onClick={() => fileRef.current?.click()} style={{ minHeight: 96, borderStyle: 'dashed' }}>
              <Upload size={18} aria-hidden="true" /> Choose the {active.accept?.replace('.', '')} file
            </button>
          </section>
        )}

        {error && <div className="card" role="alert" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', fontSize: 14 }}>{error}</div>}

        {/* Preview */}
        {tab !== 'steam' && stage === 'parsed' && (
          <section className="card" aria-labelledby="imp-preview">
            <h2 id="imp-preview" className="card-title">Ready to import</h2>
            <p style={{ margin: '10px 0 14px', fontSize: 15, color: 'var(--text-mid)' }}>
              <span className="num" style={{ fontSize: 30, color: 'var(--text-hi)', marginRight: 8 }}>{preview.length}</span>entries found
            </p>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 20 }}>
              {Object.entries(byCat).map(([cat, count]) => (
                <span key={cat} style={{ fontSize: 14, color: 'var(--text-dim)' }}><strong className="num" style={{ fontSize: 18, color: 'var(--text-hi)', marginRight: 6 }}>{count}</strong>{cat}</span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={handleImport}>Import {preview.length} Entries</button>
              <button type="button" className="btn" onClick={reset}>Cancel</button>
            </div>
          </section>
        )}

        {/* Importing */}
        {tab !== 'steam' && stage === 'importing' && (
          <section className="card" aria-busy="true" aria-labelledby="imp-progress">
            <h2 id="imp-progress" className="card-title" style={{ marginBottom: 12 }}>{enrichStatus ? 'Fetching artwork from MyAnimeList…' : 'Importing…'}</h2>
            <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
            <p className="muted small num" style={{ marginTop: 8 }}>{enrichStatus ? `${enrichStatus.current} of ${enrichStatus.total}` : `${progress}%`}</p>
          </section>
        )}

        {/* Done */}
        {tab !== 'steam' && stage === 'done' && result && (
          <section className="card" aria-labelledby="imp-done">
            <h2 id="imp-done" className="card-title">Import complete</h2>
            <p style={{ margin: '8px 0 4px', fontSize: 22, fontWeight: 600, color: 'var(--text-hi)' }}>{result.imported} entries added</p>
            {result.skipped > 0 && <p className="hint">{result.skipped} skipped because they are already in your library.</p>}
            <button type="button" className="btn" onClick={reset} style={{ marginTop: 16 }}>Import Another</button>
          </section>
        )}

        {/* Utility tools */}
        <section className="card" aria-labelledby="imp-covers" style={{ marginTop: 12 }}>
          <h2 id="imp-covers" className="card-title">Fetch missing covers</h2>
          <p className="hint" style={{ margin: '4px 0 14px' }}>Looks up cover art for any entry still missing one, through the built-in catalog search.</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="btn" onClick={runBackfill} disabled={busy}>Fetch Covers</button>
            {coverProgress && <span className="muted small num" role="status">{coverProgress.done} of {coverProgress.total}…</span>}
          </div>
          {note && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: '12px 0 0' }}>{note}</p>}
        </section>
      </div>
    </div>
  )
}
