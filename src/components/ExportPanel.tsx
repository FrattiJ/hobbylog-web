'use client'

import { useState } from 'react'
import { accentVar } from './ui/accent'
import { Upload, Check } from 'lucide-react'
import { HOBBIES } from '@/lib/hobbies'
import { HOBBY_ICON_MAP } from './hobbyIcons'
import { useHobbies } from './HobbyContext'
import type { HobbyCategory } from '@/types/database'


type Format = 'xlsx' | 'csv'

export default function ExportPanel() {
  const { enabledIds } = useHobbies()
  // Default to what you actually track; everything else is still selectable in
  // case you turned a hobby off but kept its entries.
  const [picked, setPicked] = useState<HobbyCategory[]>(enabledIds)
  const [format, setFormat] = useState<Format>('xlsx')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const toggle = (id: HobbyCategory) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  async function run() {
    if (picked.length === 0) { setMsg('Pick at least one hobby to export.'); return }
    setBusy(true)
    setMsg(null)
    try {
      // Loaded on demand: the writers are dead weight in the bundle for everyone
      // who never exports, which is nearly everyone.
      const [{ collectSheets, download, fileStamp }, { makeXlsx, toCsv }, { makeZip }] = await Promise.all([
        import('@/lib/exportData'),
        import('@/lib/xlsx'),
        import('@/lib/zip'),
      ])

      // HOBBIES order, not click order, so two exports of the same selection
      // produce the same workbook.
      const ordered = HOBBIES.map((h) => h.id).filter((id) => picked.includes(id))
      const sheets = await collectSheets(ordered)
      if (sheets.length === 0) {
        setMsg('Nothing to export yet — those hobbies have no entries.')
        setBusy(false)
        return
      }

      const stamp = fileStamp()
      if (format === 'xlsx') {
        download(makeXlsx(sheets), `hobbylog-${stamp}.xlsx`)
      } else if (sheets.length === 1) {
        const blob = new Blob([toCsv(sheets[0])], { type: 'text/csv;charset=utf-8' })
        download(blob, `hobbylog-${slug(sheets[0].name)}-${stamp}.csv`)
      } else {
        // One CSV can only hold one table, and browsers won't reliably fire a
        // burst of downloads, so several tables ship as a zip of CSVs.
        const zip = makeZip(uniqueNames(sheets.map((s) => slug(s.name))).map((name, i) => ({
          name: `${name}.csv`,
          content: toCsv(sheets[i]),
        })))
        download(zip, `hobbylog-${stamp}.zip`)
      }

      const tables = sheets.length === 1 ? '1 table' : `${sheets.length} tables`
      const rows = sheets.reduce((n, s) => n + s.rows.length, 0)
      setMsg(`Exported ${tables}, ${rows.toLocaleString()} rows.`)
    } catch (e) {
      setMsg(e instanceof Error ? `Export failed: ${e.message}` : 'Export failed — please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="export-title">
      <h2 id="export-title" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Upload size={16} aria-hidden="true" /> Export your data</h2>
      <p className="hint" style={{ margin: '4px 0 14px' }}>
        Your library as a spreadsheet: every entry, review, session log, workout, set and record. It is yours to take wherever you like.
      </p>

      <div className="field">
        <span className="label" id="export-what">What to include</span>
        <div role="group" aria-labelledby="export-what" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
          {HOBBIES.map((h) => {
            const Icon = HOBBY_ICON_MAP[h.icon]
            const on = picked.includes(h.id)
            return (
              <button key={h.id} type="button" className="chip" aria-pressed={on} onClick={() => toggle(h.id)} style={{ justifyContent: 'flex-start', minHeight: 42, ...accentVar(h.accent) }}>
                {Icon && <Icon size={16} />}
                <span style={{ flex: 1, textAlign: 'left' }}>{h.pluralLabel}</span>
                {on && <Check size={14} aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      </div>

      <div className="field" style={{ marginTop: 16 }}>
        <span className="label" id="export-format">Format</span>
        <div className="chips" role="group" aria-labelledby="export-format">
          {([['xlsx', 'Excel (.xlsx)'], ['csv', 'CSV']] as const).map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={format === id} onClick={() => setFormat(id)}>{label}</button>
          ))}
        </div>
        <p className="hint">
          {format === 'xlsx'
            ? 'One workbook, one sheet per hobby, plus sheets for session logs, workouts, sets and records.'
            : 'One CSV per table. Pick more than one and they arrive together in a .zip, since a CSV only holds a single table.'}
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" onClick={run} disabled={busy || picked.length === 0}>{busy ? 'Building…' : 'Export'}</button>
        {msg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: 0 }}>{msg}</p>}
      </div>
    </section>
  )
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'data'
}

// Two sheet names can slug down to the same filename. Today none of them do,
// but a zip with duplicate entries is one unzippers reject outright, so don't
// leave it resting on that.
function uniqueNames(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name) => {
    let out = name
    let n = 2
    while (used.has(out)) out = `${name}-${n++}`
    used.add(out)
    return out
  })
}
