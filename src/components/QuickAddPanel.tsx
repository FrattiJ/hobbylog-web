'use client'

import { useState } from 'react'
import AddEntryModal from './AddEntryModal'
import { HOBBY_ICON_MAP } from './hobbyIcons'
import { useHobbies } from './HobbyContext'
import Dialog from './ui/Dialog'
import { accentVar } from './ui/accent'
import type { HobbyCategory } from '@/types/database'

// Opened from a hobby's own page, it goes straight to that hobby's form.
export default function QuickAddPanel({ initial, onClose, onAdded }: { initial?: HobbyCategory; onClose: () => void; onAdded?: () => void }) {
  const [selected, setSelected] = useState<HobbyCategory | null>(initial ?? null)
  const { enabledHobbies } = useHobbies()

  if (selected) {
    return <AddEntryModal hobbyId={selected} onClose={onClose} onAdded={() => { onAdded?.() }} onBack={() => setSelected(null)} />
  }

  return (
    <Dialog title="Add to which hobby?" onClose={onClose} width={440}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {/* Fitness isn't an entry you add — it has its own section. */}
        {enabledHobbies.filter((h) => !h.customSection).map((h) => {
          const Icon = HOBBY_ICON_MAP[h.icon]
          return (
            <button key={h.id} type="button" className="btn" onClick={() => setSelected(h.id)}
              style={{ justifyContent: 'flex-start', minHeight: 48, ...accentVar(h.accent) }}>
              {Icon && <span className="ink" style={{ display: 'flex' }}><Icon size={18} /></span>}
              {h.pluralLabel}
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}
