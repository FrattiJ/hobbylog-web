'use client'

import { useState } from 'react'
import { accentVar } from '@/components/ui/accent'
import { Check, ArrowLeft, ArrowRight } from 'lucide-react'
import { HOBBIES } from '@/lib/hobbies'
import { HOBBY_ICON_MAP } from './hobbyIcons'
import type { HobbyCategory } from '@/types/database'

const gridBg: React.CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none',
  backgroundImage: 'linear-gradient(var(--border-dim) 1px, transparent 1px), linear-gradient(90deg, var(--border-dim) 1px, transparent 1px)',
  backgroundSize: '40px 40px', opacity: 0.25,
}

const IMPORT_SOURCES = [
  { label: 'Steam', blurb: 'Games and playtime' },
  { label: 'MyAnimeList', blurb: 'Anime and manga' },
  { label: 'Goodreads', blurb: 'Books' },
  { label: 'Letterboxd', blurb: 'Films' },
]

export default function OnboardingSelector({ onComplete }: { onComplete: (ids: HobbyCategory[], goToImport: boolean) => Promise<void> }) {
  const [step, setStep] = useState<'hobbies' | 'imports'>('hobbies')
  const [selected, setSelected] = useState<HobbyCategory[]>(HOBBIES.map((h) => h.id))
  const [busy, setBusy] = useState(false)

  function toggle(id: HobbyCategory) {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  async function finish(goToImport: boolean) {
    if (selected.length === 0) return
    setBusy(true)
    await onComplete(selected, goToImport)
  }

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', position: 'relative' }}>
      <div aria-hidden="true" style={gridBg} />
      <div style={{ width: '100%', maxWidth: 720, position: 'relative', zIndex: 1 }}>
        <div style={{ marginBottom: 28 }}>
          <p className="muted" style={{ fontSize: 14, margin: '0 0 8px' }}>{step === 'hobbies' ? 'Step 1 of 2' : 'Step 2 of 2'}</p>
          <h1 className="page-title" style={{ fontSize: 28 }}>{step === 'hobbies' ? 'What do you track?' : 'Bring in your lists?'}</h1>
          <p style={{ fontSize: 15, color: 'var(--text-mid)', margin: '10px 0 0', lineHeight: 1.6, maxWidth: '60ch' }}>
            {step === 'hobbies'
              ? 'Pick the hobbies you want in your library. You can change these any time in Settings.'
              : 'Already keep lists somewhere else? Import them now so your library starts full, or skip and add things by hand. You can import later from Settings.'}
          </p>
        </div>

        {step === 'hobbies' ? (
          <>
            <div role="group" aria-label="Hobbies to track" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, marginBottom: 28 }}>
              {HOBBIES.map((h) => {
                const Icon = HOBBY_ICON_MAP[h.icon]
                const active = selected.includes(h.id)
                return (
                  <button key={h.id} type="button" className="chip" aria-pressed={active} onClick={() => toggle(h.id)}
                    style={{ flexDirection: 'column', justifyContent: 'center', gap: 10, minHeight: 104, position: 'relative', ...accentVar(h.accent) }}>
                    {active && <Check size={16} aria-hidden="true" style={{ position: 'absolute', top: 8, right: 8 }} />}
                    {Icon && <Icon size={26} />}
                    <span style={{ fontSize: 15 }}>{h.pluralLabel}</span>
                  </button>
                )
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep('imports')} disabled={selected.length === 0}>
                Continue <ArrowRight size={18} aria-hidden="true" />
              </button>
              <span className="muted" role="status" style={{ fontSize: 14 }}>{selected.length} selected</span>
            </div>
          </>
        ) : (
          <>
            <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, margin: '0 0 28px' }}>
              {IMPORT_SOURCES.map((src) => (
                <li key={src.label} className="card" style={{ padding: '14px 16px' }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--text-hi)' }}>{src.label}</span>
                  <span className="muted" style={{ display: 'block', fontSize: 14, marginTop: 3 }}>{src.blurb}</span>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => finish(true)} disabled={busy}>{busy ? 'Setting Up…' : 'Set Up Imports'}</button>
              <button type="button" className="btn btn-lg" onClick={() => finish(false)} disabled={busy}>Skip for Now</button>
              <button type="button" className="link-btn" onClick={() => setStep('hobbies')} disabled={busy}><ArrowLeft size={15} aria-hidden="true" /> Back</button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
