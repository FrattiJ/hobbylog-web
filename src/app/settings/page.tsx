'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { accentVar } from '@/components/ui/accent'
import { Moon, Sun, Check, Trash2, Camera, Download, MessageSquare, Inbox, RefreshCw, Bug, Lightbulb, ChevronRight } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { clearAllData, getProfile, setUsername, setAvatar, submitFeedback, deleteMyAccount, isAdminUser, getFeedbackInbox, type FeedbackItem } from '@/lib/db'
import { cropSquareAvatarBlob } from '@/lib/image'
import { getTheme, setTheme, getDisplaySize, setDisplaySize, type Theme, type DisplaySize } from '@/lib/theme'
import { HOBBIES } from '@/lib/hobbies'
import { HOBBY_ICON_MAP } from '@/components/hobbyIcons'
import { useHobbies } from '@/components/HobbyContext'
import ExportPanel from '@/components/ExportPanel'
import TimeWindowsPanel from '@/components/TimeWindowsPanel'
import ReadingPacePanel from '@/components/ReadingPacePanel'
import NewPasswordForm from '@/components/NewPasswordForm'
import { useConfirm } from '@/components/ConfirmDialog'

export default function SettingsPage() {
  const { enabledIds, setEnabledIds } = useHobbies()
  const [email, setEmail] = useState('')
  const [theme, setThemeState] = useState<Theme>(() => getTheme())
  const [displaySize, setDisplaySizeState] = useState<DisplaySize>(() => getDisplaySize())
  const confirm = useConfirm()
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const [fbKind, setFbKind] = useState<'bug' | 'feature'>('bug')
  const [fbText, setFbText] = useState('')
  const [fbBusy, setFbBusy] = useState(false)
  const [fbMsg, setFbMsg] = useState<string | null>(null)

  const [isAdmin, setIsAdmin] = useState(false)
  const [inbox, setInbox] = useState<FeedbackItem[] | null>(null)
  const [inboxBusy, setInboxBusy] = useState(false)

  const [username, setUsernameState] = useState('')
  const [usernameMsg, setUsernameMsg] = useState<string | null>(null)
  const [savingName, setSavingName] = useState(false)
  const [avatar, setAvatarState] = useState<string | null>(null)
  const avatarRef = useRef<HTMLInputElement>(null)
  const [pwOpen, setPwOpen] = useState(false)
  const [pwMsg, setPwMsg] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? ''))
    getProfile().then((p) => { setUsernameState(p.username ?? ''); setAvatarState(p.avatar_url) }).catch(() => {})
    isAdminUser().then((admin) => { setIsAdmin(admin); if (admin) loadInbox() }).catch(() => {})
  }, [])

  async function loadInbox() {
    setInboxBusy(true)
    try { setInbox(await getFeedbackInbox()) } catch { /* non-admin or transient */ }
    setInboxBusy(false)
  }

  async function saveUsername() {
    setSavingName(true); setUsernameMsg(null)
    try {
      await setUsername(username)
      setUsernameMsg('Username saved — friends can find you by this handle.')
    } catch (e) { setUsernameMsg((e as Error).message) }
    setSavingName(false)
  }

  async function pickAvatar(file: File) {
    try {
      setAvatarState(await setAvatar(await cropSquareAvatarBlob(file)))
    } catch { /* ignore bad image */ }
    if (avatarRef.current) avatarRef.current.value = ''
  }

  async function removeAvatar() {
    await setAvatar(null); setAvatarState(null)
  }

  function changeTheme(t: Theme) { setTheme(t); setThemeState(t) }
  function changeDisplaySize(s: DisplaySize) { setDisplaySize(s); setDisplaySizeState(s) }

  async function sendFeedback() {
    if (!fbText.trim()) return
    setFbBusy(true); setFbMsg(null)
    try {
      await submitFeedback(fbKind, fbText)
      setFbText(''); setFbMsg('Thanks! Your feedback was sent.')
    } catch { setFbMsg('Could not send — please try again.') }
    setFbBusy(false)
  }

  async function toggleHobby(id: typeof HOBBIES[number]['id']) {
    const next = enabledIds.includes(id) ? enabledIds.filter((x) => x !== id) : [...enabledIds, id]
    if (next.length === 0) return
    await setEnabledIds(next)
  }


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

  async function deleteAccount() {
    if (!(await confirm({
      title: 'Delete your account?',
      body: 'This permanently deletes your profile, your library, your workouts and your friendships, and signs you out. It cannot be undone.',
      confirmLabel: 'Delete Account',
      danger: true,
    }))) return
    setDeleteBusy(true)
    try {
      await deleteMyAccount()
      await supabase.auth.signOut()
    } catch { setMsg('Could not delete account — please try again.'); setDeleteBusy(false) }
  }

  const sizeLabel: Record<DisplaySize, string> = { compact: 'Compact', normal: 'Normal', large: 'Large', xl: 'Extra large' }

  return (
    <div className="page narrow">
      <div className="page-head"><h1 className="page-title">Settings</h1></div>

      <div className="settings">
        <section className="card" aria-labelledby="set-account">
          <h2 id="set-account" className="card-title">Account</h2>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '16px 0 18px' }}>
            <span className="avatar" aria-hidden="true" style={{ width: 64, height: 64, fontSize: 26 }}>
              {avatar
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={avatar} alt="" loading="lazy" decoding="async" />
                : (username || email || 'O')[0]?.toUpperCase()}
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
              <input ref={avatarRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pickAvatar(f) }} />
              <button type="button" className="btn btn-sm" onClick={() => avatarRef.current?.click()}>
                <Camera size={15} aria-hidden="true" /> {avatar ? 'Change Photo' : 'Upload Photo'}
              </button>
              {avatar && <button type="button" className="link-btn" onClick={removeAvatar}>Remove photo</button>}
            </div>
          </div>

          <p className="muted" style={{ fontSize: 14, margin: '0 0 16px' }}>Signed in as {email}</p>

          <div className="field">
            <label className="label" htmlFor="set-username">Username</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input id="set-username" className="input" value={username} onChange={(e) => setUsernameState(e.target.value)} placeholder="pick_a_handle" spellCheck={false} autoComplete="off" style={{ flex: '1 1 200px', minWidth: 0, width: 'auto' }} />
              <button type="button" className="btn" onClick={saveUsername} disabled={savingName}>{savingName ? 'Saving…' : 'Save'}</button>
            </div>
            <p className="hint">Friends find you by this name.</p>
            {usernameMsg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: 0, lineHeight: 1.6 }}>{usernameMsg}</p>}
          </div>

          {pwOpen && (
            <div style={{ maxWidth: 360, margin: '16px 0 0' }}>
              <NewPasswordForm submitLabel="Update Password" onDone={() => { setPwOpen(false); setPwMsg('Password updated.') }} />
            </div>
          )}
          {pwMsg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: '16px 0 0' }}>{pwMsg}</p>}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-dim)' }}>
            <button type="button" className="btn" onClick={() => { setPwOpen((o) => !o); setPwMsg(null) }}>{pwOpen ? 'Cancel' : 'Change Password'}</button>
            <button type="button" className="btn" onClick={() => supabase.auth.signOut()}>Sign Out</button>
          </div>
        </section>

        <section className="card" aria-labelledby="set-hobbies">
          <h2 id="set-hobbies" className="card-title">Tracked hobbies</h2>
          <p className="hint" style={{ margin: '4px 0 14px' }}>Turned off hobbies leave the sidebar, Home and the timeline. Nothing in them is deleted.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
            {HOBBIES.map((h) => {
              const Icon = HOBBY_ICON_MAP[h.icon]
              const active = enabledIds.includes(h.id)
              return (
                <button key={h.id} type="button" className="chip" aria-pressed={active} onClick={() => toggleHobby(h.id)}
                  style={{ justifyContent: 'flex-start', minHeight: 42, ...accentVar(h.accent) }}>
                  {Icon && <Icon size={16} />}
                  <span style={{ flex: 1, textAlign: 'left' }}>{h.pluralLabel}</span>
                  {active && <Check size={14} aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        </section>

        <section className="card" aria-labelledby="set-look">
          <h2 id="set-look" className="card-title">Appearance</h2>
          <div className="field" style={{ marginTop: 14 }}>
            <span className="label" id="set-theme">Theme</span>
            <div className="chips" role="group" aria-labelledby="set-theme">
              {([['dark', Moon, 'Dark'], ['light', Sun, 'Light']] as const).map(([t, Icon, label]) => (
                <button key={t} type="button" className="chip" aria-pressed={theme === t} onClick={() => changeTheme(t)}>
                  <Icon size={15} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="field" style={{ marginTop: 18 }}>
            <span className="label" id="set-size">Display size</span>
            <p className="hint">Scales the whole interface: compact fits more, larger is easier to read.</p>
            <div className="chips" role="group" aria-labelledby="set-size">
              {(['compact', 'normal', 'large', 'xl'] as DisplaySize[]).map((sz) => (
                <button key={sz} type="button" className="chip" aria-pressed={displaySize === sz} onClick={() => changeDisplaySize(sz)}>{sizeLabel[sz]}</button>
              ))}
            </div>
          </div>
        </section>

        <TimeWindowsPanel />
        <ReadingPacePanel />

        <Link href="/import" className="card settings-link">
          <Download size={20} aria-hidden="true" style={{ color: 'var(--text-mid)', flexShrink: 0 }} />
          <span style={{ flex: 1 }}>
            <span className="card-title" style={{ display: 'block' }}>Import and sync</span>
            <span className="hint" style={{ display: 'block', marginTop: 2 }}>Connect Steam, or import from MyAnimeList, Goodreads and Letterboxd.</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" style={{ color: 'var(--text-dim)' }} />
        </Link>

        <ExportPanel />

        <section className="card" aria-labelledby="set-feedback">
          <h2 id="set-feedback" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MessageSquare size={16} aria-hidden="true" /> Feedback</h2>
          <p className="hint" style={{ margin: '4px 0 12px' }}>Found a bug or have an idea? Send it straight to the developer.</p>
          <div className="chips" role="group" aria-label="Kind of feedback" style={{ marginBottom: 10 }}>
            {(['bug', 'feature'] as const).map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={fbKind === k} onClick={() => setFbKind(k)}>
                {k === 'bug' ? <><Bug size={15} aria-hidden="true" /> Bug</> : <><Lightbulb size={15} aria-hidden="true" /> Idea</>}
              </button>
            ))}
          </div>
          <textarea className="textarea" aria-label="Your feedback" value={fbText} onChange={(e) => setFbText(e.target.value)} rows={3}
            placeholder={fbKind === 'bug' ? 'What happened, and what did you expect?' : 'What would you like to see?'} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={sendFeedback} disabled={fbBusy || !fbText.trim()}>{fbBusy ? 'Sending…' : 'Send'}</button>
            {fbMsg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', margin: 0 }}>{fbMsg}</p>}
          </div>
        </section>

        {/* Admin: feedback inbox, only rendered for the admin account. */}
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

        <section className="card" aria-labelledby="set-delete" style={{ borderColor: 'color-mix(in srgb, #f15959 40%, var(--border-dim))' }}>
          <h2 id="set-delete" className="card-title">Delete account</h2>
          <p className="hint" style={{ margin: '4px 0 14px' }}>
            Clear just your entries, or permanently delete your whole account: profile, logs, friends, everything. Neither can be undone.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-danger" onClick={clearData}><Trash2 size={15} aria-hidden="true" /> Clear All Data</button>
            <button type="button" className="btn btn-danger-solid" onClick={deleteAccount} disabled={deleteBusy}>
              <Trash2 size={15} aria-hidden="true" /> {deleteBusy ? 'Deleting…' : 'Delete Account'}
            </button>
          </div>
          {msg && <p role="status" style={{ fontSize: 14, color: 'var(--text-mid)', marginTop: 12 }}>{msg}</p>}
        </section>
      </div>
    </div>
  )
}
