'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Sparkles, Compass, Loader2, CalendarClock, AlertTriangle, Target, Heart } from 'lucide-react'
import {
  getAllEntries, getSessionActivity, getTimeWindows, insertEntry, updateEntry,
  normalizeBacklogPriorities, getTasteOverrides, setTasteOverrides, ENTRIES_CHANGED_EVENT, WINDOWS_CHANGED_EVENT, type SessionActivity,
} from '@/lib/db'
import { backfillTaste, needsTasteEnrichment } from '@/lib/entries'
import { buildTasteProfile, entryHours, tagsOf, type TasteProfile } from '@/lib/taste'
import {
  buildBrief, discoverySlots, isAvoided, excludeOwned, fetchCandidates, pickNextUp, scoreCandidates,
  type Candidate, type DiscoveryPick, type NextUpPick,
} from '@/lib/recommend'
import {
  bestWindowFor, fitsIn, fmtHours, upcomingOccurrences, weeklyHobbyHours,
  windowTitle, DAY_SHORT, type FitPick, type TimeWindow, type WindowOccurrence,
} from '@/lib/windows'
import { HOBBY_MAP, STATUS_COLORS, STATUS_LABELS, HOBBIES } from '@/lib/hobbies'
import type { Entry, HobbyCategory } from '@/types/database'
import { useHobbies } from '@/components/HobbyContext'
import { useToast } from '@/components/Toast'
import { accentVar } from '@/components/ui/accent'
import { Panel, Tag, Btn, Reasons, ScoreBar, Empty, Cover, Suggestion } from './ui'
import { readParamOneOf, useUrlParams } from '@/lib/urlState'
import { todayIso } from '@/lib/format'
import PlanPanel from './PlanPanel'
import TastePanel from './TastePanel'
import type { TasteCorrections } from '@/lib/taste'

type Mode = 'next' | 'time' | 'plan' | 'discover' | 'taste'

const MODES: Array<{ id: Mode; label: string; icon: typeof Sparkles; accent: string }> = [
  { id: 'next',     label: 'Next Up',       icon: Sparkles,      accent: '#a577f2' },
  { id: 'time',     label: 'Time I Have',   icon: CalendarClock, accent: '#d97706' },
  { id: 'plan',     label: 'Plan',          icon: Target,        accent: '#5f8df1' },
  { id: 'discover', label: 'Discover',      icon: Compass,       accent: '#22c55e' },
  { id: 'taste',    label: 'Your Taste',    icon: Heart,         accent: '#ed539f' },
]

const hrs = (h: number) => (h >= 10 ? `${Math.round(h)}h` : `${Math.round(h * 10) / 10}h`)

/** "video games", or "video games and movies", or "video games, movies and TV shows". */
function listCats(cats: HobbyCategory[]): string {
  const names = cats.map((c) => HOBBY_MAP[c]?.pluralLabel.toLowerCase() ?? c)
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

const NO_CORRECTIONS: TasteCorrections = { avoid: [], neutral: [] }

export default function SuggestionsPage() {
  const router = useRouter()
  const { enabledHobbies } = useHobbies()
  const toast = useToast()

  const [entries, setEntries] = useState<Entry[]>([])
  const [activity, setActivity] = useState<SessionActivity>({ byEntry: new Map(), log: [] })
  const [windows, setWindows] = useState<TimeWindow[]>([])
  const [loading, setLoading] = useState(true)
  // Null until the saved corrections load: correcting before then would save over them.
  const [corrections, setCorrections] = useState<TasteCorrections | null>(null)
  const saveChain = useRef<Promise<void>>(Promise.resolve())
  // Which list, and which hobby it is narrowed to, are part of the URL.
  const [mode, setMode] = useState<Mode>(() => readParamOneOf('tab', MODES.map((m) => m.id)) ?? 'next')
  const [category, setCategory] = useState<HobbyCategory | 'all'>(() => readParamOneOf('hobby', HOBBIES.map((h) => h.id)) ?? 'all')
  useUrlParams({ tab: mode === 'next' ? null : mode, hobby: category === 'all' ? null : category })

  const [enriching, setEnriching] = useState<{ done: number; total: number } | null>(null)
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  // Categories whose genres were pooled from other hobbies, and categories that
  // could not be asked for at all. Both used to be silent, which made a working
  // engine look broken.
  const [borrowed, setBorrowed] = useState<HobbyCategory[]>([])
  const [skipped, setSkipped] = useState<HobbyCategory[]>([])
  const [finding, setFinding] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    return Promise.all([
      getAllEntries(),
      getSessionActivity().catch(() => ({ byEntry: new Map(), log: [] })),
      // Windows are optional: the page has to work for someone who never declares one.
      getTimeWindows().catch(() => [] as TimeWindow[]),
    ])
      .then(([e, a, w]) => { setEntries(e); setActivity(a); setWindows(w) })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
    const onChange = () => { load() }
    window.addEventListener(ENTRIES_CHANGED_EVENT, onChange)
    window.addEventListener(WINDOWS_CHANGED_EVENT, onChange)
    return () => {
      window.removeEventListener(ENTRIES_CHANGED_EVENT, onChange)
      window.removeEventListener(WINDOWS_CHANGED_EVENT, onChange)
    }
  }, [load])

  function applyCorrections(next: TasteCorrections) {
    setCorrections(next)
    fetchSeq.current++
    setFinding(false)
    setCandidates(null)
  }
  useEffect(() => {
    getTasteOverrides().then(applyCorrections).catch(() => toast.error('Could not load your taste corrections. Reload to change them.'))
  }, [])
  function correct(next: TasteCorrections) {
    applyCorrections(next)
    // One save at a time, in click order, so a quick Undo cannot land first.
    saveChain.current = saveChain.current.then(() => setTasteOverrides(next)).catch(() => { toast.error('Could not save that correction. Try again.') })
  }

  const profile: TasteProfile = useMemo(() => buildTasteProfile(entries, activity, corrections ?? undefined), [entries, activity, corrections])

  const entryHobbies = enabledHobbies.filter((h) => !h.customSection)
  const inScope = useCallback(
    (c: HobbyCategory) => category === 'all' ? entryHobbies.some((h) => h.id === c) : c === category,
    [category, entryHobbies]
  )

  const nextUp = useMemo(
    () => pickNextUp(entries.filter((e) => inScope(e.hobby_category)), profile, 8),
    [entries, profile, inScope]
  )
  // The plan works from the same scope, and fills the time in the order Next
  // Up would pick: the whole ranking, not just the eight shown on that tab.
  const scoped = useMemo(() => entries.filter((e) => inScope(e.hobby_category)), [entries, inScope])
  const planRank = useMemo(() => pickNextUp(scoped, profile, scoped.length).map((p) => p.entry.id), [scoped, profile])
  // ── The time side ────────────────────────────────────────────────────────
  // `now` is captured once per mount rather than read inside the memo: a Date
  // read during render would make every re-render produce different windows.
  const [now] = useState(() => new Date())
  const occurrences = useMemo(() => upcomingOccurrences(windows, now, 5), [windows, now])

  // Which sitting is being planned for. Null means the manual "I have N hours"
  // box, which is what someone with no windows declared uses.
  const [slot, setSlot] = useState<number | null>(0)
  const [manualHours, setManualHours] = useState(2)

  const chosen: WindowOccurrence | null = slot != null ? occurrences[slot] ?? null : null
  const availableHours = chosen ? chosen.hoursLeft : manualHours

  const fits = useMemo(
    () => fitsIn(entries.filter((e) => inScope(e.hobby_category) && !(e.status === 'backlog' && isAvoided(tagsOf(e), profile))), availableHours).slice(0, 12),
    [entries, inScope, availableHours, profile]
  )

  const missingData = useMemo(() => entries.filter(needsTasteEnrichment).length, [entries])
  const ration = useMemo(() => discoverySlots(profile), [profile])

  // ── Actions ────────────────────────────────────────────────────────────────

  async function setStatus(e: Entry, status: Entry['status'], label: string) {
    setBusy(e.id)
    try {
      const patch: Partial<Entry> = { status }
      const today = todayIso()
      if (status === 'in_progress' && !e.date_started) patch.date_started = today
      if (status === 'completed') patch.date_completed = today
      await updateEntry(e.id, patch)
      // Leaving the backlog opens a gap in the ranking, so close it.
      if (e.status === 'backlog') await normalizeBacklogPriorities(e.hobby_category)
      toast.success(`${e.title} — ${label}`)
    } catch {
      toast.error(`Couldn't update ${e.title}`)
    } finally {
      setBusy(null)
    }
  }

  async function addCandidate(c: Candidate) {
    setBusy(c.external_id)
    try {
      await insertEntry({
        hobby_category: c.category,
        title: c.title,
        status: 'backlog',
        rating: null,
        notes: null,
        progress_current: 0,
        progress_total: c.progress_total,
        cover_url: c.cover_url,
        external_id: c.external_id,
        external_source: c.external_source,
        metadata: { ...c.metadata, added_via: 'suggestion' },
        book_subtype: (c.book_subtype as Entry['book_subtype']) ?? null,
        current_season: null,
        current_episode: null,
        priority: null,
        date_started: null,
        date_completed: null,
      })
      setCandidates((prev) => prev?.filter((x) => x.external_id !== c.external_id) ?? null)
      toast.success(`${c.title} added to your backlog`)
    } catch {
      toast.error(`Couldn't add ${c.title}`)
    } finally {
      setBusy(null)
    }
  }

  async function runEnrich() {
    setEnriching({ done: 0, total: missingData })
    try {
      const n = await backfillTaste((done, total) => setEnriching({ done, total }))
      await load()
      toast.success(n > 0 ? `Enriched ${n} ${n === 1 ? 'entry' : 'entries'}` : 'Nothing new found')
    } catch {
      toast.error('Enrichment failed partway — try again')
    } finally {
      setEnriching(null)
    }
  }

  // A fetch started with an older taste or filter is ignored when it lands.
  const fetchSeq = useRef(0)
  const findCandidates = useCallback(async () => {
    const mine = ++fetchSeq.current
    setFinding(true)
    try {
      const cats = (category === 'all' ? entryHobbies.map((h) => h.id) : [category])
        .filter((c) => !HOBBY_MAP[c].manualOnly)
      const borrowedCats: HobbyCategory[] = []
      const skippedCats: HobbyCategory[] = []
      const briefs = cats.flatMap((c) => {
        const brief = buildBrief(c, entries, profile)
        if (!brief) { skippedCats.push(c); return [] }
        if (brief.borrowedFrom?.length) borrowedCats.push(c)
        if (c !== 'books') return [brief]
        // Manga and prose come from different catalogues and read nothing alike,
        // so books get one brief per sub-type you actually track.
        const subs = [...new Set(entries.filter((e) => e.hobby_category === 'books').map((e) => e.book_subtype))]
        const wanted = subs.includes('manga') ? ['manga', 'book'] : ['book']
        return wanted.map((subtype) => ({ ...brief, subtype }))
      })
      setBorrowed(borrowedCats)
      setSkipped(skippedCats)
      if (briefs.length === 0) {
        setCandidates([])
        setProblems([])
        return
      }
      const res = await fetchCandidates(briefs)
      if (mine !== fetchSeq.current) return
      setCandidates(excludeOwned(res.candidates, entries))
      setProblems(res.problems)
    } finally {
      if (mine === fetchSeq.current) setFinding(false)
    }
  }, [category, entryHobbies, entries, profile])

  // Fetch once when Discover is first opened — not on page load, so the catalogs
  // only get hit when you actually ask for new things.
  useEffect(() => {
    if (mode === 'discover' && candidates === null && !finding && entries.length > 0) findCandidates()
  }, [mode, candidates, finding, entries.length, findCandidates])

  const discoveries: DiscoveryPick[] = useMemo(() => {
    if (!candidates) return []
    const byCat = new Map<HobbyCategory, DiscoveryPick[]>()
    for (const c of candidates) {
      if (!inScope(c.category)) continue
      const brief = buildBrief(c.category, entries, profile)
      const [scored] = scoreCandidates([c], profile, brief)
      const list = byCat.get(c.category) ?? []
      list.push(scored)
      byCat.set(c.category, list)
    }
    // The ration is per media type, so one noisy category can't eat every slot.
    return [...byCat.values()]
      .flatMap((list) => list.sort((a, b) => b.score - a.score).slice(0, ration.slots))
      .sort((a, b) => b.score - a.score)
  }, [candidates, entries, profile, inScope, ration.slots])

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="page medium" aria-busy="true" aria-label="Loading">
        <div className="page-head"><h1 className="page-title">What Next</h1></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          {[...Array(4)].map((_, i) => <div key={i} className="mech-skeleton" style={{ height: 96, animationDelay: `${i * 80}ms` }} />)}
        </div>
      </div>
    )
  }

  const activeMode = MODES.find((m) => m.id === mode)!

  return (
    <div className="page medium">
      <div className="page-head">
        <div>
          <h1 className="page-title">What Next</h1>
          <p className="page-sub">Picked from your own library and taste.</p>
        </div>
      </div>

      {entries.length < 5 ? (
        <Panel accent="#a577f2" title="Not enough history yet">
          <Empty>
            Suggestions come entirely from your own library.<br />
            Log a few more titles, and rate the ones you have finished, and this page fills in.
          </Empty>
        </Panel>
      ) : (
        <>
          {/* ── Mode + category selector ── */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="tabs" role="tablist" aria-label="What to suggest" style={{ flex: '1 1 auto', minWidth: 0, marginBottom: 0 }}>
              {MODES.map((m) => {
                const on = mode === m.id
                const Icon = m.icon
                const count = m.id === 'next' ? nextUp.length
                  : m.id === 'time' ? fits.filter((f) => f.fit === 'finish').length : null
                return (
                  <button key={m.id} type="button" role="tab" className="tab" aria-selected={on} onClick={() => setMode(m.id)}>
                    <Icon size={16} aria-hidden="true" /> {m.label}
                    {count ? <span className="count">{count}</span> : null}
                  </button>
                )
              })}
            </div>
            <select aria-label="Filter by hobby" className={`select select-tool${category !== 'all' ? ' on' : ''}`} value={category} onChange={(e) => { setCategory(e.target.value as HobbyCategory | 'all'); setCandidates(null) }}>
              <option value="all">All hobbies</option>
              {entryHobbies.map((h) => <option key={h.id} value={h.id}>{h.pluralLabel}</option>)}
            </select>
          </div>

          {/* ── Mode bodies ── */}
          {mode === 'next' && (
            <Panel accent={activeMode.accent}
              title="Next Up"
              sub="From what you own: your ranking, corrected for what you actually finish.">
              {nextUp.length === 0 ? (
                <Empty>Nothing in your backlog for this filter.<br />Your backlog being empty is the point — go find something in Discover.</Empty>
              ) : (
                <div className="sg-list">
                  {nextUp.map((p, i) => (
                    <NextUpRow key={p.entry.id} pick={p} index={i} busy={busy === p.entry.id}
                      plan={bestWindowFor(p.entry, windows)}
                      onStart={() => setStatus(p.entry, 'in_progress', 'started')}
                      onOpen={() => router.push(`/entry?id=${p.entry.id}`)} />
                  ))}
                </div>
              )}
            </Panel>
          )}

          {mode === 'time' && (
            <Panel accent={activeMode.accent}
              title="Time I Have"
              sub="What fits the time you have, best use of it first.">
              {/* Pick the sitting. Declared windows first, then a manual box so
                  this still works for someone who never set a window up. */}
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
                {occurrences.map((o, i) => {
                  const on = slot === i
                  return (
                    <button key={`${o.window.id}-${o.start.toISOString()}`} type="button" className="chip slot" aria-pressed={on} onClick={() => setSlot(i)}>
                      <span style={{ fontWeight: 600 }}>{o.isNow ? 'Right now' : whenLabel(o, now)}</span>
                      <span className="slot-sub">
                        {fmtHours(o.hoursLeft)}{o.isNow ? ' left' : ''} · {windowTitle(o.window)}
                      </span>
                    </button>
                  )
                })}
                <button type="button" className="chip slot" aria-pressed={chosen == null} onClick={() => setSlot(null)}>
                  <span style={{ fontWeight: 600 }}>Some other time</span>
                  <span className="slot-sub">Say how long</span>
                </button>
              </div>

              {chosen == null && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                  <label className="label" htmlFor="sg-hours">I have</label>
                  <input id="sg-hours" className="input input-sm input-num" type="number" min={0.25} max={24} step={0.25} value={manualHours}
                    onChange={(e) => setManualHours(Math.max(0.25, Math.min(24, Number(e.target.value) || 0.25)))} style={{ width: 86 }} />
                  <span className="muted small">hours</span>
                </div>
              )}

              {windows.length === 0 && (
                <p style={{ fontSize: 12, color: 'var(--text-dim)', margin: '0 0 16px', lineHeight: 1.7 }}>
                  No weekly windows declared, so this is a one-off answer. Set them up in{' '}
                  <Link href="/settings?s=time" className="ink" style={{ ...accentVar('#d97706') }}>Settings &rarr; Hobby Time</Link>.
                </p>
              )}

              {fits.length === 0 ? (
                <Empty>
                  Nothing in your backlog fits {fmtHours(availableHours)}.<br />
                  Either everything you own runs longer than that, or the lengths aren&apos;t filled in yet.
                </Empty>
              ) : (
                <div className="sg-list">
                  {fits.map((f) => (
                    <FitRow key={f.entry.id} pick={f} busy={busy === f.entry.id}
                      onStart={() => setStatus(f.entry, 'in_progress', 'started')}
                      onOpen={() => router.push(`/entry?id=${f.entry.id}`)} />
                  ))}
                </div>
              )}
            </Panel>
          )}

          {mode === 'plan' && (
            <PlanPanel entries={scoped} rank={planRank}
              paceHours={profile.pace.hoursPerWeek} windowHours={weeklyHobbyHours(windows)} />
          )}

          {mode === 'discover' && (
            <Panel accent={activeMode.accent}
              title="Discover"
              sub={ration.note}
              right={
                <Btn color="#22c55e" onClick={findCandidates} disabled={finding}>
                  {finding ? 'Searching…' : 'Refresh'}
                </Btn>
              }>
              {finding ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '32px 0' }}>
                  <Loader2 size={15} className="ink" style={{ animation: 'spin 1s linear infinite', ...accentVar('#22c55e') }} />
                  <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                    Searching the Catalogs
                  </span>
                </div>
              ) : discoveries.length === 0 ? (
                <Empty>
                  {problems.length > 0 ? <>A catalog didn&apos;t answer, so this is incomplete rather than empty.</>
                    : <>Nothing new to suggest for this filter.<br />
                      Rate a few finished titles highly — &ldquo;more like this&rdquo; is where the good
                      suggestions come from.</>}
                </Empty>
              ) : (
                <div className="sg-list">
                  {discoveries.map((d, i) => (
                    <DiscoverRow key={`${d.candidate.external_source}:${d.candidate.external_id}`}
                      pick={d} index={i} busy={busy === d.candidate.external_id}
                      onAdd={() => addCandidate(d.candidate)} />
                  ))}
                </div>
              )}
              {borrowed.length > 0 && (
                <p className="ink" style={{ fontSize: 12, margin: '0 0 14px', lineHeight: 1.7, ...accentVar('#099bbe') }}>
                  You haven&apos;t finished anything in {listCats(borrowed)} yet, so those are
                  matched on the genres you finish everywhere else.
                </p>
              )}
              {skipped.length > 0 && (
                <p style={{ fontSize: 12, color: 'var(--text-dim)', margin: '0 0 14px', lineHeight: 1.7 }}>
                  Nothing asked for {listCats(skipped)} — no finished, rated or genre-tagged
                  entries anywhere to go on yet.
                </p>
              )}
              {problems.length > 0 && (
                <p className="ink" style={{ fontSize: 12, margin: '14px 0 0', lineHeight: 1.7, ...accentVar('#d97706') }}>
                  Some catalogs didn&apos;t answer: {problems.join(' · ')}. Results below are
                  partial — try Refresh.
                </p>
              )}
            </Panel>
          )}

          {mode === 'taste' && (
            <TastePanel profile={profile} hobbies={entryHobbies.map((h) => h.id)} only={category === 'all' ? null : category}
              backlogHours={scoped.reduce((sum, e) => sum + (e.status === 'backlog' ? entryHours(e) : 0), 0)} corrections={corrections ?? NO_CORRECTIONS} onCorrect={corrections ? correct : undefined}
              missingData={missingData} enriching={enriching} onEnrich={runEnrich} />
          )}
        </>
      )}
    </div>
  )
}

// ── Profile readout ──────────────────────────────────────────────────────────

// ── Rows ─────────────────────────────────────────────────────────────────────

function Note({ icon: Icon, children }: { icon: typeof Sparkles; children: React.ReactNode }) {
  return (
    <p className="ink" style={{ display: 'flex', gap: 7, fontSize: 14, margin: 0, lineHeight: 1.45, ...accentVar('#d97706') }}>
      <Icon size={15} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{children}</span>
    </p>
  )
}

function NextUpRow({ pick, index, busy, plan, onStart, onOpen }: {
  pick: NextUpPick; index: number; busy: boolean
  /** Which of the user's declared windows this item is actually for, if any. */
  plan: ReturnType<typeof bestWindowFor>
  onStart: () => void; onOpen: () => void
}) {
  const e = pick.entry
  const accent = HOBBY_MAP[e.hobby_category]?.accent ?? '#a577f2'
  const h = entryHours(e)
  return (
    <Suggestion accent={accent}
      cover={<Cover url={e.cover_url} title={e.title} accent={accent} rank={index + 1} />}
      title={e.title}
      tags={<>
        <Tag color={accent}>{HOBBY_MAP[e.hobby_category]?.label}</Tag>
        {h > 0 && <Tag>{hrs(h)}</Tag>}
        {pick.priorityRank != null && <Tag color="#d97706">Your #{pick.priorityRank}</Tag>}
      </>}
      actions={<>
        <Btn color={accent} filled onClick={onStart} disabled={busy}>Start</Btn>
        <Btn onClick={onOpen}>Open</Btn>
      </>}>
      {pick.override && <Note icon={AlertTriangle}>{pick.override}</Note>}
      <Reasons items={pick.reasons} accent={accent} />
      {plan && <Note icon={CalendarClock}>{plan.reason}</Note>}
    </Suggestion>
  )
}

/** "Tonight", "Tomorrow", "Sun" — how far off a sitting is, in plain words. */
function whenLabel(o: WindowOccurrence, now: Date): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startDay = new Date(o.start.getFullYear(), o.start.getMonth(), o.start.getDate()).getTime()
  const days = Math.round((startDay - midnight) / 86400000)
  if (days === 0) return o.start.getHours() >= 17 ? 'Tonight' : 'Today'
  if (days === 1) return 'Tomorrow'
  // A weekly block comes round again inside the list, so the second Friday has
  // to say which Friday it is -- otherwise it reads as a duplicate of tonight.
  return (days >= 7 ? 'Next ' : '') + DAY_SHORT[o.start.getDay()]
}

function FitRow({ pick, busy, onStart, onOpen }: {
  pick: FitPick; busy: boolean; onStart: () => void; onOpen: () => void
}) {
  const e = pick.entry
  const hobbyAccent = HOBBY_MAP[e.hobby_category]?.accent ?? '#a577f2'
  const fitColor = pick.fit === 'finish' ? '#22c55e' : pick.fit === 'dent' ? '#d97706' : 'var(--text-dim)'
  return (
    <Suggestion accent={fitColor}
      cover={<Cover url={e.cover_url} title={e.title} accent={hobbyAccent} size="sm" />}
      title={e.title}
      tags={<>
        <Tag color={hobbyAccent}>{HOBBY_MAP[e.hobby_category]?.label}</Tag>
        <Tag color={fitColor}>{pick.fit === 'finish' ? 'Finishes it' : 'Will not finish'}</Tag>
        <Tag>{fmtHours(pick.hoursRemaining)} left</Tag>
        {e.status === 'in_progress' && <Tag color={STATUS_COLORS.in_progress}>{STATUS_LABELS.in_progress}</Tag>}
      </>}
      actions={<>
        {e.status === 'backlog' && <Btn color={fitColor} filled onClick={onStart} disabled={busy}>Start</Btn>}
        <Btn onClick={onOpen}>Open</Btn>
      </>}>
      <p style={{ fontSize: 14, color: 'var(--text-mid)', margin: 0, lineHeight: 1.45 }}>
        {pick.reason}
      </p>
    </Suggestion>
  )
}


function DiscoverRow({ pick, index, busy, onAdd }: {
  pick: DiscoveryPick; index: number; busy: boolean; onAdd: () => void
}) {
  const c = pick.candidate
  const accent = HOBBY_MAP[c.category]?.accent ?? '#22c55e'
  return (
    <Suggestion accent={accent}
      cover={<Cover url={c.cover_url} title={c.title} accent={accent} rank={index + 1} />}
      title={<>{c.title} {c.year ? <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>({c.year})</span> : null}</>}
      tags={<>
        <Tag color={accent}>{HOBBY_MAP[c.category]?.label}</Tag>
        {c.hours != null && c.hours > 0 && <Tag>{hrs(c.hours)}</Tag>}
        {c.ongoing && <Tag color="#d97706">Still airing</Tag>}
        {c.tags.slice(0, 3).map((t) => <Tag key={t}>{t}</Tag>)}
      </>}
      actions={<Btn color={accent} filled onClick={onAdd} disabled={busy}>Add to Backlog</Btn>}>
      <Reasons items={pick.reasons} accent={accent} />
      <ScoreBar score={pick.score} accent={accent} />
    </Suggestion>
  )
}

// ── The model, laid bare ─────────────────────────────────────────────────────

