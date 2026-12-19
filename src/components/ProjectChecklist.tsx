'use client'

import { useState } from 'react'
import { accentVar } from './ui/accent'
import { Plus, Trash2, Check, ChevronUp, ChevronDown } from 'lucide-react'

export interface ChecklistItem { id: string; text: string; done: boolean }

function newId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
}

export default function ProjectChecklist({ items, accent, onChange }: {
  items: ChecklistItem[]
  accent: string
  onChange: (items: ChecklistItem[]) => void
}) {
  const [text, setText] = useState('')
  const [flashId, setFlashId] = useState<string | null>(null)
  const done = items.filter((i) => i.done).length
  const pct = items.length ? Math.round((done / items.length) * 100) : 0

  function add() {
    const t = text.trim()
    if (!t) return
    onChange([...items, { id: newId(), text: t, done: false }])
    setText('')
  }
  function toggle(id: string) { onChange(items.map((i) => (i.id === id ? { ...i, done: !i.done } : i))) }
  function remove(id: string) { onChange(items.filter((i) => i.id !== id)) }
  function move(index: number, dir: -1 | 1) {
    const to = index + dir
    if (to < 0 || to >= items.length) return
    const id = items[index].id
    const next = [...items]
    ;[next[index], next[to]] = [next[to], next[index]]
    onChange(next)
    setFlashId(id)
    setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), 500)
  }

  return (
    <div style={accentVar(accent)}>
      <div className="card-head" style={{ marginBottom: 10 }}>
        <h3 className="card-title">Build checklist</h3>
        {items.length > 0 && <span className="muted small">{done} of {items.length} · {pct}%</span>}
      </div>

      {items.length > 0 && <div className="bar" aria-hidden="true" style={{ marginBottom: 12 }}><span style={{ width: `${pct}%`, transition: 'width 0.3s ease' }} /></div>}

      <ul className="rows" style={{ marginBottom: 12 }}>
        {items.map((it, idx) => (
          <li key={it.id} className="row" style={{ background: flashId === it.id ? 'color-mix(in srgb, var(--accent) 20%, var(--bg-base))' : 'var(--bg-base)', borderColor: flashId === it.id ? 'var(--accent)' : undefined, padding: '6px 8px', transition: 'background-color 0.45s ease, border-color 0.45s ease' }}>
            <button type="button" role="checkbox" aria-checked={it.done} onClick={() => toggle(it.id)} aria-label={it.text}
              className="tile-check" style={{ position: 'static', width: 22, height: 22, cursor: 'pointer', ...(it.done ? { background: 'var(--accent)', borderColor: 'var(--accent)' } : {}) }}>
              {it.done && <Check size={14} aria-hidden="true" />}
            </button>
            <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: it.done ? 'var(--text-dim)' : 'var(--text-hi)', textDecoration: it.done ? 'line-through' : 'none', overflowWrap: 'anywhere' }}>{it.text}</span>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label={`Move ${it.text} up`}><ChevronUp size={16} aria-hidden="true" /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} aria-label={`Move ${it.text} down`}><ChevronDown size={16} aria-hidden="true" /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => remove(it.id)} aria-label={`Remove ${it.text}`}><Trash2 size={15} aria-hidden="true" /></button>
          </li>
        ))}
      </ul>

      <div style={{ display: 'flex', gap: 8 }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') add() }}
          placeholder="Add a step" spellCheck autoCapitalize="sentences" aria-label="Add a step" style={{ flex: 1, minWidth: 0, width: 'auto' }} />
        <button type="button" className="btn" onClick={add} disabled={!text.trim()}><Plus size={15} aria-hidden="true" /> Add</button>
      </div>
    </div>
  )
}
