'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, ChevronRight, Layers, Palette, Clock, Database, MessageSquare, UserCog } from 'lucide-react'
import { oneOf } from '@/lib/urlState'
import HobbiesSection from '@/components/settings/HobbiesSection'
import AppearanceSection from '@/components/settings/AppearanceSection'
import ReadingTimeSection from '@/components/settings/ReadingTimeSection'
import DataSection from '@/components/settings/DataSection'
import FeedbackSection from '@/components/settings/FeedbackSection'
import AccountSection from '@/components/settings/AccountSection'

// Settings the way a phone does it: a short list of sections, each opening its
// own page. On a laptop the list stays on the left and the section opens beside
// it. Your name, photo and invite link live on Profile.
const SECTIONS = [
  { id: 'hobbies', title: 'Hobbies', sub: 'Which hobbies you track', Icon: Layers, Body: HobbiesSection },
  { id: 'appearance', title: 'Appearance', sub: 'Theme and display size', Icon: Palette, Body: AppearanceSection },
  { id: 'time', title: 'Reading and time', sub: 'Your free time and reading pace', Icon: Clock, Body: ReadingTimeSection },
  { id: 'data', title: 'Data', sub: 'Import, export and clearing', Icon: Database, Body: DataSection },
  { id: 'feedback', title: 'Help and feedback', sub: 'Report a bug or suggest an idea', Icon: MessageSquare, Body: FeedbackSection },
  { id: 'account', title: 'Account', sub: 'Email, password, sign out', Icon: UserCog, Body: AccountSection },
] as const

type SectionId = typeof SECTIONS[number]['id']

function SettingsInner() {
  const chosen = oneOf(useSearchParams().get('s'), SECTIONS.map((x) => x.id) as SectionId[])
  const current = SECTIONS.find((x) => x.id === (chosen ?? 'hobbies'))!

  return (
    <div className="page medium">
      <div className="settings-layout" data-open={chosen ? 'true' : 'false'}>
        <nav className="settings-nav" aria-label="Settings sections">
          <div className="page-head"><h1 className="page-title">Settings</h1></div>
          <ul className="settings-list">
            {SECTIONS.map(({ id, title, sub, Icon }) => (
              <li key={id}>
                <Link href={`/settings?s=${id}`} className="settings-item" aria-current={current.id === id ? 'page' : undefined} scroll={false}>
                  <span className="settings-icon"><Icon size={18} aria-hidden="true" /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="settings-title">{title}</span>
                    <span className="settings-sub">{sub}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="settings-chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section className="settings-panel" aria-labelledby="settings-panel-title">
          <Link href="/settings" className="link-btn settings-back"><ArrowLeft size={16} aria-hidden="true" /> Settings</Link>
          <h2 id="settings-panel-title" className="settings-panel-title">{current.title}</h2>
          <current.Body />
        </section>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="page medium" />}>
      <SettingsInner />
    </Suspense>
  )
}
