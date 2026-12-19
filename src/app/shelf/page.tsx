'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Entry, HobbyCategory } from '@/types/database'
import { ENTRY_HOBBIES } from '@/lib/hobbies'
import { getAllEntries, ENTRIES_CHANGED_EVENT } from '@/lib/db'
import { useHobbies } from '@/components/HobbyContext'
import ShelfWall from '@/components/ShelfWall'
import HistoryTabs from '@/components/HistoryTabs'
import { accentVar } from '@/components/ui/accent'
import { readParamOneOf, useUrlParams } from '@/lib/urlState'
import { timesFinished } from '@/lib/finishes'

// Everything you have finished, across hobbies, as one wall of covers. The
// backlog is a list of things to do; this is the record of what got done.
// Recipes are left out: "made it" is not a finish, and Cooking keeps its own
// Made tab.
const SHELF_HOBBIES = ENTRY_HOBBIES.filter((h) => !h.recipe)

export default function ShelfPage() {
  const { enabledIds } = useHobbies()
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [hobbyFilter, setHobbyFilter] = useState<HobbyCategory | 'all'>(() => readParamOneOf('hobby', SHELF_HOBBIES.map((h) => h.id)) ?? 'all')
  useUrlParams({ hobby: hobbyFilter === 'all' ? null : hobbyFilter })

  useEffect(() => {
    const load = () => { getAllEntries().then(setEntries).catch(() => setEntries([])) }
    load()
    window.addEventListener(ENTRIES_CHANGED_EVENT, load)
    return () => window.removeEventListener(ENTRIES_CHANGED_EVENT, load)
  }, [])

  const hobbies = SHELF_HOBBIES.filter((h) => enabledIds.includes(h.id))
  // Anything finished at least once, including something you are in the
  // middle of again. The counts are of finishes, so a reread counts twice.
  const finished = (entries ?? []).filter((e) => timesFinished(e) > 0 && hobbies.some((h) => h.id === e.hobby_category))
  const finishCount = (list: Entry[]) => list.reduce((t, e) => t + timesFinished(e), 0)
  const withFinishes = hobbies
    .map((h) => ({ hobby: h, count: finishCount(finished.filter((e) => e.hobby_category === h.id)) }))
    .filter((x) => x.count > 0)
  const shown = hobbyFilter === 'all' ? finished : finished.filter((e) => e.hobby_category === hobbyFilter)
  const total = finishCount(finished)

  return (
    <div className="page">
      <HistoryTabs sub={entries === null
        ? 'Loading…'
        : finished.length === 0
          ? 'Everything you finish lands here.'
          : `${total} finished across ${withFinishes.length} ${withFinishes.length === 1 ? 'hobby' : 'hobbies'}`} />

      {entries === null ? (
        <div className="cover-grid" aria-busy="true" aria-label="Loading">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="mech-skeleton" style={{ aspectRatio: '2 / 3', animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      ) : finished.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">Your shelf is empty</h2>
          <p>Mark something as completed and its cover goes up here, with the date and your rating.</p>
          <div className="empty-actions"><Link href="/dashboard" className="btn">Go Home</Link></div>
        </div>
      ) : (
        <>
          {withFinishes.length > 1 && (
            <div className="chips scroll" role="tablist" aria-label="Filter by hobby" style={{ marginBottom: 24 }}>
              <button type="button" role="tab" className="chip" aria-selected={hobbyFilter === 'all'} onClick={() => setHobbyFilter('all')}>
                All <span className="count">{total}</span>
              </button>
              {withFinishes.map(({ hobby, count }) => (
                <button key={hobby.id} type="button" role="tab" className="chip" aria-selected={hobbyFilter === hobby.id} style={accentVar(hobby.accent)}
                  onClick={() => setHobbyFilter(hobbyFilter === hobby.id ? 'all' : hobby.id)}>
                  {hobby.pluralLabel} <span className="count">{count}</span>
                </button>
              ))}
            </div>
          )}
          <ShelfWall entries={shown} showHobby={hobbyFilter === 'all'} />
        </>
      )}
    </div>
  )
}
