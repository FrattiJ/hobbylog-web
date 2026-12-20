'use client'

import { useEffect, useState } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import { ensureGithubHook, getCommitTally, type CommitTally, type GithubHook } from '@/lib/github/hook'
import { formatDay, isoDayOf } from '@/lib/format'
import { useToast } from '../Toast'

/**
 * A project linked to a GitHub repository: what has arrived from it, and the
 * one-time webhook setup that makes commits arrive. The setup leads until the
 * first commit lands, then folds away.
 */
export function GithubCard({ entryId, repo }: { entryId: string; repo: string }) {
  const { success, error: toastError } = useToast()
  const [hook, setHook] = useState<GithubHook | null>(null)
  const [tally, setTally] = useState<CommitTally | null>(null)

  useEffect(() => {
    ensureGithubHook().then(setHook).catch(() => {})
    getCommitTally(entryId, repo).then(setTally).catch(() => {})
  }, [entryId, repo])

  if (!hook || !tally) return null

  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); success(`${what} copied`) }
    catch { toastError('Could not copy. Try again.') }
  }
  const steps = (
    <ol className="steps">
      <li>
        <a className="link-btn" href={`https://github.com/${repo}/settings/hooks/new`} target="_blank" rel="noreferrer">
          Open the new webhook page on GitHub <ExternalLink size={14} aria-hidden="true" />
        </a>
      </li>
      <li>
        Paste this into Payload URL.
        <button type="button" className="btn btn-sm" onClick={() => copy(`${window.location.origin}/api/github/webhook/${hook.hookId}`, 'Payload URL')}>
          <Copy size={14} aria-hidden="true" /> Copy Payload URL
        </button>
      </li>
      <li>Set Content type to application/json.</li>
      <li>
        Paste this into Secret.
        <button type="button" className="btn btn-sm" onClick={() => copy(hook.secret, 'Secret')}>
          <Copy size={14} aria-hidden="true" /> Copy Secret
        </button>
      </li>
      <li>Leave it on &ldquo;Just the push event&rdquo; and press Add webhook.</li>
    </ol>
  )

  return (
    <section className="card" aria-labelledby="github-title">
      <div className="card-head">
        <h2 id="github-title" className="card-title">GitHub</h2>
        <a className="link-btn" href={`https://github.com/${repo}`} target="_blank" rel="noreferrer">{repo}</a>
      </div>
      {tally.count === 0 ? (
        <>
          <p className="hint" style={{ marginBottom: 12 }}>No commits yet. Add the webhook to this repository once, and each day you push becomes a session here, with your commit messages as its note.</p>
          {steps}
        </>
      ) : (
        <>
          <p className="hint">
            {tally.count} {tally.count === 1 ? 'commit' : 'commits'} logged, the latest on {formatDay(isoDayOf(tally.latest))}. Each day you push becomes one session, with a time estimated from the gaps between commits.
          </p>
          <details className="disclosure">
            <summary>Webhook setup</summary>
            {steps}
          </details>
        </>
      )}
    </section>
  )
}
