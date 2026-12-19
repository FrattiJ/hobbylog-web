'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Camera, Settings, Users } from 'lucide-react'
import { getProfile, setUsername, setAvatar, getAllEntries, listFriends, PROFILE_CHANGED_EVENT } from '@/lib/db'
import { cropSquareAvatarBlob } from '@/lib/image'
import Avatar from '@/components/ui/Avatar'
import InviteCard from '@/components/InviteCard'
import { useToast } from '@/components/Toast'

// You as friends see you: photo, username, a few figures, and your invite link.
export default function ProfilePage() {
  const { success, error: toastError } = useToast()
  const [username, setUsernameState] = useState('')
  const [saved, setSaved] = useState('')
  const [avatar, setAvatarState] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [counts, setCounts] = useState<{ entries: number; finished: number; friends: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getProfile().then((p) => { setUsernameState(p.username ?? ''); setSaved(p.username ?? ''); setAvatarState(p.avatar_url) }).catch(() => {})
    Promise.all([getAllEntries(), listFriends()])
      .then(([entries, friends]) => setCounts({ entries: entries.length, finished: entries.filter((e) => e.status === 'completed').length, friends: friends.length }))
      .catch(() => {})
  }, [])

  async function saveName() {
    setSaving(true)
    try { await setUsername(username); setSaved(username.trim()); success('Username saved'); window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT)) }
    catch (e) { toastError((e as Error).message) }
    setSaving(false)
  }

  async function pickAvatar(file: File) {
    try { setAvatarState(await setAvatar(await cropSquareAvatarBlob(file))) }
    catch { toastError('Could not use that image. Try another.') }
    if (fileRef.current) fileRef.current.value = ''
  }

  async function removeAvatar() {
    await setAvatar(null)
    setAvatarState(null)
  }

  return (
    <div className="page narrow">
      <div className="profile-head">
        <Avatar url={avatar} name={saved} size={88} />
        <div style={{ minWidth: 0 }}>
          <h1 className="page-title" style={{ textTransform: 'none' }}>{saved || 'Your profile'}</h1>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pickAvatar(f) }} />
            <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}><Camera size={14} aria-hidden="true" /> {avatar ? 'Change Photo' : 'Add a Photo'}</button>
            {avatar && <button type="button" className="btn btn-sm btn-ghost" onClick={removeAvatar}>Remove</button>}
          </div>
        </div>
      </div>

      {counts && (
        <dl className="figures" style={{ marginBottom: 20, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div><dt>Entries</dt><dd>{counts.entries.toLocaleString()}</dd></div>
          <div><dt>Finished</dt><dd>{counts.finished.toLocaleString()}</dd></div>
          <Link href="/friends?tab=friends" className="figure"><span className="fig-label">Friends</span><span className="fig-value" style={{ display: 'block' }}>{counts.friends}</span></Link>
        </dl>
      )}

      <div className="settings">
        <section className="card" aria-labelledby="profile-name">
          <h2 id="profile-name" className="card-title">Username</h2>
          <p className="hint" style={{ margin: '4px 0 10px' }}>Friends find you by this name, and it is what they see on your activity.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="input" aria-label="Username" value={username} onChange={(e) => setUsernameState(e.target.value)} placeholder="pick_a_handle" spellCheck={false} autoComplete="off" style={{ flex: '1 1 200px', width: 'auto', minWidth: 0 }} />
            <button type="button" className="btn" onClick={saveName} disabled={saving || username.trim() === saved}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </section>

        <InviteCard handle={saved} />

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/friends" className="btn"><Users size={16} aria-hidden="true" /> Friends</Link>
          <Link href="/settings" className="btn"><Settings size={16} aria-hidden="true" /> Settings</Link>
        </div>
      </div>
    </div>
  )
}
