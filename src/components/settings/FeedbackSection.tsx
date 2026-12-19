'use client'

import { useEffect, useState } from 'react'
import { Inbox, RefreshCw, Bug, Lightbulb } from 'lucide-react'
import { submitFeedback, isAdminUser, getFeedbackInbox, type FeedbackItem } from '@/lib/db'
import { accentVar } from '@/components/ui/accent'

export default function FeedbackSection() {
  const [kind, setKind] = useState<'bug' | 'feature'>('bug')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [inbox, setInbox] = useState<FeedbackItem[] | null>(null)
  const [inboxBusy, setInboxBusy] = useState(false)

  async function loadInbox() {
    setInboxBusy(true)
    try { setInbox(await getFeedbackInbox()) } catch { /* non-admin or transient */ }
    setInboxBusy(false)
  }

  useEffect(() => {
    isAdminUser().then((admin) => { setIsAdmin(admin); if (admin) loadInbox() }).catch(() => {})
  }, [])

  async function send() {
    if (!text.trim()) return
    setBusy(true); setMsg(null)
    try { await submitFeedback(kind, text); setText(''); setMsg('Thanks. Your feedback was sent.') }
    catch { setMsg('Could not send. Try again.') }
    setBusy(false)
  }

  return (
    <div className="settings">
      <section className="card">
        <p className="hint" style={{ margin: '0 0 12px' }}>Found a bug or have an idea? Send it straight to the developer.</p>
        <div className="chips" role="group" aria-label="Kind of feedback" style={{ marginBottom: 10 }}>
          {(['bug', 'feature'] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'bug' ? <><Bug size={15} aria-hidden="true" /> Bug</> : <><Lightbulb size={15} aria-hidden="true" /> Idea</>}
            </button>
          ))}
        </div>
        <textarea className="textarea" aria-label="Your feedback" value={text} onChange={(e) => setText(e.target.value)} rows={4}
          placeholder={kind === 'bug' ? 'What happened, and what did you expect?' : 'What would you like to see?'} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={send} disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</button>
          {msg && <p role="status" className="hint" style={{ margin: 0 }}>{msg}</p>}
        </div>
      </section>

      {isAdmin && (
        <section className="card" aria-labelledby="set-inbox">
          <div className="card-head">
            <h2 id="set-inbox" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Inbox size={16} aria-hidden="true" /> Feedback inbox
              {inbox && <span className="muted num" style={{ fontWeight: 400 }}>{inbox.length}</span>}
            </h2>
            <button type="button" className="btn btn-sm" onClick={loadInbox} disabled={inboxBusy}>
              <RefreshCw size={14} aria-hidden="true" /> {inboxBusy ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
          {inbox && inbox.length === 0 && <p className="hint">No feedback yet.</p>}
          <ul className="rows">
            {(inbox ?? []).map((f) => (
              <li key={f.id} className="card" style={{ background: 'var(--bg-base)', padding: '10px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <span className="tag" style={accentVar(f.kind === 'bug' ? '#f15959' : '#099bbe')}>{f.kind === 'bug' ? 'Bug' : 'Idea'}</span>
                  <span style={{ fontSize: 13, color: 'var(--text-hi)' }}>{f.username || f.email || 'unknown'}</span>
                  <span className="muted small" style={{ marginLeft: 'auto' }}>{new Date(f.created_at).toLocaleString()}</span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-mid)', lineHeight: 1.5, margin: 0, whiteSpace: 'pre-wrap' }}>{f.message}</p>
                {f.page && <p className="hint" style={{ marginTop: 6 }}>on {f.page}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
