'use client'

import { SlidersHorizontal } from 'lucide-react'
import Dialog from './Dialog'

// On a phone a page's sort and filter controls move off the page into a panel,
// so results start near the top. ui.css shows the button only on a phone.

export function FiltersButton({ active, onOpen, style }: { active: number; onOpen: () => void; style?: React.CSSProperties }) {
  return (
    <button type="button" className="btn filters-btn" onClick={onOpen} aria-haspopup="dialog" style={style}>
      <SlidersHorizontal size={16} aria-hidden="true" /> Filters{active > 0 && <span className="count num">{active}</span>}
    </button>
  )
}

export function FiltersSheet({ active, results, onClear, onClose, children }: {
  active: number
  results: number
  onClear: () => void
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <Dialog title="Sort and filter" onClose={onClose} width={420}
      footer={(
        <>
          {active > 0 && <button type="button" className="btn btn-ghost" onClick={onClear}>Clear Filters</button>}
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={onClose}>Show {results} {results === 1 ? 'Entry' : 'Entries'}</button>
        </>
      )}>
      <div className="lib-sheet">{children}</div>
    </Dialog>
  )
}
