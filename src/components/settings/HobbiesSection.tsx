'use client'

import { Check } from 'lucide-react'
import { HOBBIES } from '@/lib/hobbies'
import { HOBBY_ICON_MAP } from '@/components/hobbyIcons'
import { useHobbies } from '@/components/HobbyContext'
import { accentVar } from '@/components/ui/accent'

export default function HobbiesSection() {
  const { enabledIds, setEnabledIds } = useHobbies()

  async function toggle(id: typeof HOBBIES[number]['id']) {
    const next = enabledIds.includes(id) ? enabledIds.filter((x) => x !== id) : [...enabledIds, id]
    if (next.length === 0) return
    await setEnabledIds(next)
  }

  return (
    <section className="card">
      <p className="hint" style={{ margin: '0 0 14px' }}>Turned off hobbies leave the sidebar, Home and the timeline. Nothing in them is deleted.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
        {HOBBIES.map((h) => {
          const Icon = HOBBY_ICON_MAP[h.icon]
          const active = enabledIds.includes(h.id)
          return (
            <button key={h.id} type="button" className="chip" aria-pressed={active} onClick={() => toggle(h.id)}
              style={{ justifyContent: 'flex-start', minHeight: 42, ...accentVar(h.accent) }}>
              {Icon && <Icon size={16} />}
              <span style={{ flex: 1, textAlign: 'left' }}>{h.pluralLabel}</span>
              {active && <Check size={14} aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </section>
  )
}
