'use client'

import { useState } from 'react'
import TodayTab from './TodayTab'
import RoutinesTab from './RoutinesTab'
import HistoryTab from './HistoryTab'
import ProgressTab from './ProgressTab'
import { ACCENT } from './ui'
import { accentVar } from '@/components/ui/accent'
import { readParamOneOf, useUrlParams } from '@/lib/urlState'

const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'routines', label: 'Routines' },
  { id: 'history', label: 'History' },
  { id: 'progress', label: 'Progress' },
] as const

type TabId = (typeof TABS)[number]['id']

const TAB_KEY = 'fitness-tab'

export default function FitnessPage() {
  // The tab is in the URL (so History or Progress can be linked to), and
  // remembered for the session for arrivals that do not name one.
  const [tab, setTab] = useState<TabId>(() => {
    const ids = TABS.map((t) => t.id)
    const fromUrl = readParamOneOf('tab', ids)
    if (fromUrl) return fromUrl
    try {
      const saved = sessionStorage.getItem(TAB_KEY) as TabId | null
      if (saved && ids.includes(saved)) return saved
    } catch { /* storage unavailable */ }
    return 'today'
  })
  useUrlParams({ tab: tab === 'today' ? null : tab })

  function select(id: TabId) {
    setTab(id)
    sessionStorage.setItem(TAB_KEY, id)
  }

  return (
    <div className="page medium" style={accentVar(ACCENT)}>
      <div className="page-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-title">Fitness</h1>
          <p className="page-sub">Build routines, log sets and track records.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Fitness sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" className="tab" aria-selected={tab === t.id} onClick={() => select(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'today' && <TodayTab />}
      {tab === 'routines' && <RoutinesTab />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'progress' && <ProgressTab />}
    </div>
  )
}
