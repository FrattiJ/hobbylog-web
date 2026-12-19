'use client'

import { useEffect, useState } from 'react'
import { Link2, Share2 } from 'lucide-react'
import { getInviteCode, resetInviteCode } from '@/lib/db'
import { useConfirm } from './ConfirmDialog'
import { useToast } from './Toast'

// Your invite link, on Friends and on your profile. Opening it makes the
// person your friend once they are signed in, even if they sign up first.
export default function InviteCard({ handle }: { handle?: string }) {
  const confirm = useConfirm()
  const { success, error: toastError } = useToast()
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  useEffect(() => { getInviteCode().then(setInviteCode).catch(() => {}) }, [])
  const myHandle = handle ?? ''
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const inviteUrl = inviteCode && typeof window !== 'undefined' ? `${window.location.origin}/friends?invite=${inviteCode}` : ''

  async function copyInvite() {
    if (!inviteUrl) return
    try { await navigator.clipboard.writeText(inviteUrl); success('Invite link copied') }
    catch { toastError('Could not copy. Select the link and copy it yourself.') }
  }
  async function newInvite() {
    if (!(await confirm({
      title: 'Make a new invite link?',
      body: 'Your current link stops working, so anyone it was forwarded to can no longer use it. Friends you already have stay friends.',
      confirmLabel: 'Make New Link',
    }))) return
    try { setInviteCode(await resetInviteCode()); success('New invite link ready') }
    catch { toastError('Could not make a new link. Try again.') }
  }
  async function shareInvite() {
    if (!inviteUrl) return
    try { await navigator.share({ title: 'Join me on Hobbylog', text: 'Track what you play, watch, read and make, and see what I am into.', url: inviteUrl }) }
    catch { /* closing the share sheet is not an error */ }
  }

  return (
    <section className="card invite-card" aria-labelledby="invite-title">
      <h2 id="invite-title" className="card-title">Invite a friend</h2>
      <p className="hint" style={{ margin: '4px 0 12px' }}>
        Send your link to anyone. When they open it and sign in, or sign up first, you are friends straight away.
      </p>
      <div className="invite-link">
        <input className="input" readOnly value={inviteUrl || 'Making your link…'} aria-label="Your invite link" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn" onClick={copyInvite} disabled={!inviteUrl}><Link2 size={16} aria-hidden="true" /> Copy</button>
        {canShare && <button type="button" className="btn btn-primary" onClick={shareInvite} disabled={!inviteUrl}><Share2 size={16} aria-hidden="true" /> Share</button>}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>
        {myHandle && <>Friends can also search for you as <strong style={{ color: 'var(--text-hi)' }}>{myHandle}</strong>. </>}
        Shared it too widely? <button type="button" className="link-btn" onClick={newInvite} disabled={!inviteUrl}>Make a new link</button>
      </p>
    </section>
  )
}
