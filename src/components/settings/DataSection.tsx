'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Download, ChevronRight, Trash2 } from 'lucide-react'
import { clearAllData } from '@/lib/db'
import ExportPanel from '@/components/ExportPanel'
import { useConfirm } from '@/components/ConfirmDialog'

export default function DataSection() {
  const confirm = useConfirm()
  const [msg, setMsg] = useState<string | null>(null)

  async function clearData() {
    if (!(await confirm({
      title: 'Clear every entry?',
      body: 'This removes your whole library: every entry, with its sessions, photos and notes. Your account, friends and settings stay. It cannot be undone, so export first if you might want it back.',
      confirmLabel: 'Clear All Data',
      danger: true,
    }))) return
    await clearAllData()
    setMsg('All entries cleared.')
  }

  return (
    <div className="settings">
      <Link href="/import" className="card settings-link">
        <Download size={20} aria-hidden="true" style={{ color: 'var(--text-mid)', flexShrink: 0 }} />
        <span style={{ flex: 1 }}>
          <span className="card-title" style={{ display: 'block' }}>Import and sync</span>
          <span className="hint" style={{ display: 'block', marginTop: 2 }}>Connect Steam, or import from MyAnimeList, Goodreads and Letterboxd.</span>
        </span>
        <ChevronRight size={18} aria-hidden="true" style={{ color: 'var(--text-dim)' }} />
      </Link>
      <ExportPanel />
      <section className="card danger-card" aria-labelledby="set-clear">
        <h2 id="set-clear" className="card-title">Clear your library</h2>
        <p className="hint" style={{ margin: '4px 0 14px' }}>Removes every entry and keeps your account, friends and settings. It cannot be undone.</p>
        <button type="button" className="btn btn-danger" onClick={clearData}><Trash2 size={15} aria-hidden="true" /> Clear All Data</button>
        {msg && <p role="status" className="hint" style={{ marginTop: 12 }}>{msg}</p>}
      </section>
    </div>
  )
}
