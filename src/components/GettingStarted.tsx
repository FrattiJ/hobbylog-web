'use client'

import { useEffect, useState } from 'react'
import { X, Search, ListOrdered, Clock, Users } from 'lucide-react'

const KEY = 'hobbylog-tips-dismissed'

const TIPS = [
  { icon: Search, title: 'Add anything', text: 'Press Add and search a title. The cover and details fill in for you.' },
  { icon: ListOrdered, title: 'Rank your backlog', text: 'On a hobby page, open Backlog and choose Rank Backlog to set what comes next.' },
  { icon: Clock, title: 'Log sessions', text: 'Log records your time and progress, and moves things to In Progress for you.' },
  { icon: Users, title: 'Add friends', text: 'Set a username in Settings so friends can find you and compare ratings.' },
]

export default function GettingStarted() {
  const [show, setShow] = useState(false)
  useEffect(() => { if (localStorage.getItem(KEY) !== '1') setShow(true) }, [])
  if (!show) return null

  function dismiss() { localStorage.setItem(KEY, '1'); setShow(false) }

  return (
    <section className="card" aria-labelledby="tips-title" style={{ marginBottom: 32 }}>
      <div className="card-head">
        <h2 id="tips-title" className="card-title">Getting started</h2>
        <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={dismiss} aria-label="Dismiss getting started">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        {TIPS.map((t) => (
          <div key={t.title} style={{ display: 'flex', gap: 12 }}>
            <t.icon size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1, color: 'var(--brand)' }} />
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: '0 0 3px', fontSize: 14, fontWeight: 600, color: 'var(--text-hi)' }}>{t.title}</p>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--text-dim)' }}>{t.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
