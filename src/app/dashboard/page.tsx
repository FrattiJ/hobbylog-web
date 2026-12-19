'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { Clock, Plus } from 'lucide-react'
import CoverTile from '@/components/CoverTile'
import GettingStarted from '@/components/GettingStarted'
import { useQuickActions } from '@/components/QuickActions'
import { getAllEntries, getSessionLog, loggedMinutesFromLog, ENTRIES_CHANGED_EVENT, type SessionLogRow } from '@/lib/db'
import { thisMonth } from '@/lib/stats'
import { latestNotes } from '@/lib/timeline'
import { getWorkoutLog, FITNESS_CHANGED_EVENT } from '@/lib/fitness/db'
import { HOBBY_MAP } from '@/lib/hobbies'
import { calcHoursWithLogged } from '@/lib/hours'
import { entryHours } from '@/lib/taste'
import type { Entry } from '@/types/database'

// How many covers a row of Home shows before pointing at the full list.
const ROW = 6

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toLocaleString()

export default function HomePage() {
  const { openAdd, openLog } = useQuickActions()
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  // The dated logs, for "this month": sessions on entries, and workouts.
  const [workoutLog, setWorkoutLog] = useState<Array<{ date: string; minutes: number }>>([])
  const [sessions, setSessions] = useState<SessionLogRow[]>([])

  useEffect(() => {
    const load = () => {
      getAllEntries().then(setEntries).finally(() => setLoading(false))
      getSessionLog().then(setSessions).catch(() => {})
    }
    const loadWorkouts = () => getWorkoutLog().then(setWorkoutLog).catch(() => {})
    load()
    loadWorkouts()
    // Refresh when entries change anywhere (Add, Log, an entry page).
    window.addEventListener(ENTRIES_CHANGED_EVENT, load)
    window.addEventListener(FITNESS_CHANGED_EVENT, loadWorkouts)
    return () => {
      window.removeEventListener(ENTRIES_CHANGED_EVENT, load)
      window.removeEventListener(FITNESS_CHANGED_EVENT, loadWorkouts)
    }
  }, [])

  const inProgress = entries.filter((e) => e.status === 'in_progress')
  const completed = entries.filter((e) => e.status === 'completed')
  const backlog = entries.filter((e) => e.status === 'backlog')

  const month = useMemo(() => thisMonth(entries, sessions, workoutLog), [entries, sessions, workoutLog])
  // The last note logged on each entry: the reminder of where it stands.
  const leftOff = useMemo(() => latestNotes(sessions), [sessions])
  const monthName = new Intl.DateTimeFormat(undefined, { month: 'long' }).format(new Date())
  // The newest dated finishes. Undated ones cannot be called recent.
  const recentlyFinished = completed
    .filter((e) => e.date_completed && !HOBBY_MAP[e.hobby_category]?.recipe)
    .sort((a, b) => (b.date_completed as string).localeCompare(a.date_completed as string))
    .slice(0, ROW)

  if (loading) {
    return (
      <div className="page" aria-busy="true" aria-label="Loading">
        <div className="page-head"><h1 className="page-title">Home</h1></div>
        <div className="cover-grid">
          {[...Array(ROW)].map((_, i) => <div key={i} className="mech-skeleton" style={{ aspectRatio: '2 / 3' }} />)}
        </div>
      </div>
    )
  }

  const net = month.net
  const library = [
    { label: 'Entries', value: entries.length.toLocaleString(), href: '/search' },
    { label: 'In progress', value: inProgress.length.toLocaleString(), href: '/search?status=in_progress' },
    { label: 'Completed', value: completed.length.toLocaleString(), href: '/search?status=completed' },
    { label: 'Backlog', value: backlog.length.toLocaleString(), href: '/search?status=backlog' },
    // The same estimates as Stats: backlog at full length, and time put in,
    // counting logged sessions for projects, art and recipes.
    { label: 'Hours left in backlog', value: oneDecimal(backlog.reduce((t, e) => t + entryHours(e), 0)), href: '/search?status=backlog' },
    { label: 'Hours spent', value: oneDecimal(calcHoursWithLogged([...inProgress, ...completed], loggedMinutesFromLog(sessions), 'spent')), href: '/stats' },
  ]

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Home</h1>
      </div>

      <GettingStarted />

      {entries.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">Nothing logged yet</h2>
          <p>Add a game, a film, a book or anything else you track, or bring a list in from Steam, Letterboxd, Goodreads or MyAnimeList.</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-primary" onClick={openAdd}><Plus size={16} aria-hidden="true" /> Add Entry</button>
            <Link href="/import" className="btn">Import a List</Link>
          </div>
        </div>
      ) : (
        <>
          {/* What you are in the middle of comes first: it is the reason to open the app. */}
          {inProgress.length > 0 && (
            <section className="section" aria-labelledby="home-continue">
              <div className="section-head">
                <h2 id="home-continue" className="section-title">Pick up where you left off</h2>
                {inProgress.length > ROW && (
                  <Link href="/search?status=in_progress" className="section-link">All {inProgress.length} in progress</Link>
                )}
              </div>
              <div className="cover-grid">
                {inProgress.slice(0, ROW).map((e) => (
                  <CoverTile key={e.id} entry={e} showStatus={false} showHobby note={leftOff.get(e.id)}
                    action={(
                      <button type="button" className="btn btn-sm btn-block" onClick={() => openLog(e.id)} aria-label={`Log a session on ${e.title}`}>
                        <Clock size={14} aria-hidden="true" /> Log
                      </button>
                    )} />
                ))}
              </div>
            </section>
          )}

          <section className="section" aria-labelledby="home-month">
            <div className="section-head">
              <h2 id="home-month" className="section-title">{monthName} so far</h2>
              <Link href="/stats" className="section-link">All stats</Link>
            </div>
            <dl className="figures">
              {[
                { label: 'Finished', value: month.finished.toLocaleString() },
                { label: 'Added', value: month.added.toLocaleString() },
                { label: 'Hours logged', value: month.hours.toLocaleString() },
                { label: net > 0 ? 'Pile grew by' : net < 0 ? 'Pile shrank by' : 'Pile', value: net === 0 ? 'Even' : Math.abs(net).toLocaleString() },
              ].map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="section" aria-labelledby="home-library">
            <div className="section-head">
              <h2 id="home-library" className="section-title">Your library</h2>
              <Link href="/search" className="section-link">Search everything</Link>
            </div>
            <div className="figures">
              {library.map((f) => (
                <Link key={f.label} href={f.href} className="figure">
                  <span className="fig-label">{f.label}</span>
                  <span className="fig-value" style={{ display: 'block' }}>{f.value}</span>
                </Link>
              ))}
            </div>
          </section>

          {recentlyFinished.length > 0 && (
            <section className="section" aria-labelledby="home-finished">
              <div className="section-head">
                <h2 id="home-finished" className="section-title">Recently finished</h2>
                <Link href="/shelf" className="section-link">Open your shelf</Link>
              </div>
              <div className="cover-grid">
                {recentlyFinished.map((e) => <CoverTile key={e.id} entry={e} context="shelf" showStatus={false} showHobby />)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
