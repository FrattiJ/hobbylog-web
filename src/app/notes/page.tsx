'use client'

import { useEffect, useRef, useState } from 'react'
import { Undo2, Redo2, Bold, Italic, Underline, List } from 'lucide-react'
import { getNotes, saveNotes } from '@/lib/db'

const FONT_SIZES = [
  { label: 'Small',  value: '2' },
  { label: 'Normal', value: '3' },
  { label: 'Large',  value: '5' },
  { label: 'Huge',   value: '6' },
]

function ToolButton({ onExec, title, children }: { onExec: () => void; title: string; children: React.ReactNode }) {
  return (
    // mousedown + preventDefault keeps focus and selection inside the editor
    <button type="button" className="btn btn-ghost btn-icon btn-sm" title={title} aria-label={title}
      onMouseDown={(e) => { e.preventDefault(); onExec() }}>
      {children}
    </button>
  )
}

export default function NotesPage() {
  const editorRef = useRef<HTMLDivElement>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [dirty, setDirty] = useState(false)

  // Load once into the uncontrolled editor so re-renders never move the caret
  useEffect(() => {
    getNotes().then((content) => {
      if (editorRef.current) editorRef.current.innerHTML = content
      setLoaded(true)
    })
  }, [])

  function flush() {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null }
    if (editorRef.current) {
      saveNotes(editorRef.current.innerHTML).then(() => setDirty(false))
    }
  }

  function scheduleSave() {
    setDirty(true)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(flush, 500)
  }

  // Save any pending edits when navigating away
  useEffect(() => {
    const editor = editorRef.current // stable for the lifetime of the page
    return () => {
      if (saveTimer.current && editor) {
        clearTimeout(saveTimer.current)
        saveNotes(editor.innerHTML)
      }
    }
  }, [])

  function exec(command: string, value?: string) {
    editorRef.current?.focus()
    document.execCommand(command, false, value)
    scheduleSave()
  }

  return (
    <div className="page medium" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <div className="page-head">
        <div>
          <h1 className="page-title">Notes</h1>
          <p className="page-sub">One scratchpad for anything that is not about a single entry.</p>
        </div>
        <span className="save-state" role="status" aria-live="polite">{dirty ? 'Saving…' : 'Saved'}</span>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: 0, marginBottom: 32 }}>
        <div role="toolbar" aria-label="Formatting" style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 10px', borderBottom: '1px solid var(--border-dim)', flexWrap: 'wrap' }}>
          <ToolButton title="Undo (Ctrl+Z)" onExec={() => exec('undo')}><Undo2 size={16} /></ToolButton>
          <ToolButton title="Redo (Ctrl+Y)" onExec={() => exec('redo')}><Redo2 size={16} /></ToolButton>
          <span aria-hidden="true" style={{ width: 1, height: 20, background: 'var(--border-dim)', margin: '0 4px' }} />
          <ToolButton title="Bold (Ctrl+B)" onExec={() => exec('bold')}><Bold size={16} /></ToolButton>
          <ToolButton title="Italic (Ctrl+I)" onExec={() => exec('italic')}><Italic size={16} /></ToolButton>
          <ToolButton title="Underline (Ctrl+U)" onExec={() => exec('underline')}><Underline size={16} /></ToolButton>
          <span aria-hidden="true" style={{ width: 1, height: 20, background: 'var(--border-dim)', margin: '0 4px' }} />
          <ToolButton title="Bullet list" onExec={() => exec('insertUnorderedList')}><List size={16} /></ToolButton>
          <select className="select input-sm" aria-label="Font size" title="Font size" defaultValue="3"
            onMouseDown={(e) => e.stopPropagation()} onChange={(e) => exec('fontSize', e.target.value)}
            style={{ width: 'auto', minHeight: 32, marginLeft: 4 }}>
            {FONT_SIZES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>

        <div
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-label="Notes"
          contentEditable={loaded}
          suppressContentEditableWarning
          onInput={scheduleSave}
          onBlur={flush}
          style={{ flex: 1, minHeight: 480, padding: '20px 24px', color: 'var(--text-hi)', fontSize: 15, lineHeight: 1.8, outline: 'none', overflowY: 'auto', cursor: 'text' }}
        />
      </div>
    </div>
  )
}
