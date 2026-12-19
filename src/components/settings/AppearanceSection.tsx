'use client'

import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { getTheme, setTheme, getDisplaySize, setDisplaySize, type Theme, type DisplaySize } from '@/lib/theme'

const SIZE_LABEL: Record<DisplaySize, string> = { compact: 'Compact', normal: 'Normal', large: 'Large', xl: 'Extra large' }

export default function AppearanceSection() {
  const [theme, setThemeState] = useState<Theme>(() => getTheme())
  const [size, setSizeState] = useState<DisplaySize>(() => getDisplaySize())

  return (
    <section className="card">
      <div className="field">
        <span className="label" id="set-theme">Theme</span>
        <div className="chips" role="group" aria-labelledby="set-theme">
          {([['dark', Moon, 'Dark'], ['light', Sun, 'Light']] as const).map(([t, Icon, label]) => (
            <button key={t} type="button" className="chip" aria-pressed={theme === t} onClick={() => { setTheme(t); setThemeState(t) }}>
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </div>
      <div className="field" style={{ marginTop: 18 }}>
        <span className="label" id="set-size">Display size</span>
        <p className="hint">Scales the whole interface: compact fits more, larger is easier to read.</p>
        <div className="chips" role="group" aria-labelledby="set-size">
          {(['compact', 'normal', 'large', 'xl'] as DisplaySize[]).map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={size === s} onClick={() => { setDisplaySize(s); setSizeState(s) }}>{SIZE_LABEL[s]}</button>
          ))}
        </div>
      </div>
    </section>
  )
}
