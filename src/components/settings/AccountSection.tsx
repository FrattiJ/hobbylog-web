'use client'

import { useEffect, useState } from 'react'
import { Trash2, LogOut } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { deleteMyAccount } from '@/lib/db'
import NewPasswordForm from '@/components/NewPasswordForm'
import { useConfirm } from '@/components/ConfirmDialog'

export default function AccountSection() {
  const confirm = useConfirm()
  const [email, setEmail] = useState('')
  const [pwOpen, setPwOpen] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? ''))
  }, [])

  async function deleteAccount() {
    if (!(await confirm({
      title: 'Delete your account?',
      body: 'This permanently deletes your profile, your library, your workouts and your friendships, and signs you out. It cannot be undone.',
      confirmLabel: 'Delete Account',
      danger: true,
    }))) return
    setDeleting(true)
    try { await deleteMyAccount(); await supabase.auth.signOut() }
    catch { setMsg('Could not delete your account. Try again.'); setDeleting(false) }
  }

  return (
    <div className="settings">
      <section className="card">
        <p className="label" style={{ margin: 0 }}>Signed in as</p>
        <p style={{ margin: '2px 0 16px', fontSize: 16, color: 'var(--text-hi)', overflowWrap: 'anywhere' }}>{email}</p>
        {pwOpen && (
          <div style={{ maxWidth: 360, marginBottom: 16 }}>
            <NewPasswordForm submitLabel="Update Password" onDone={() => { setPwOpen(false); setMsg('Password updated.') }} />
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => { setPwOpen((o) => !o); setMsg(null) }}>{pwOpen ? 'Cancel' : 'Change Password'}</button>
          <button type="button" className="btn" onClick={() => supabase.auth.signOut()}><LogOut size={15} aria-hidden="true" /> Sign Out</button>
        </div>
        {msg && <p role="status" className="hint" style={{ marginTop: 12 }}>{msg}</p>}
      </section>
      <section className="card danger-card" aria-labelledby="set-delete">
        <h2 id="set-delete" className="card-title">Delete account</h2>
        <p className="hint" style={{ margin: '4px 0 14px' }}>Permanently deletes your profile, library, workouts and friendships. It cannot be undone.</p>
        <button type="button" className="btn btn-danger-solid" onClick={deleteAccount} disabled={deleting}>
          <Trash2 size={15} aria-hidden="true" /> {deleting ? 'Deleting…' : 'Delete Account'}
        </button>
      </section>
    </div>
  )
}
