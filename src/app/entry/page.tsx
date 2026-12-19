'use client'

import { Suspense, useEffect, useState, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import EntryDetail from '@/components/EntryDetail'
import { getEntryById, ENTRIES_CHANGED_EVENT } from '@/lib/db'
import type { WebEntry } from '@/lib/entries'

function EntryInner() {
  const id = useSearchParams().get('id') ?? ''
  const router = useRouter()
  const [entry, setEntry] = useState<WebEntry | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    if (!id) { setLoading(false); return }
    getEntryById(id)
      .then((e) => setEntry((shown) => (e as unknown as WebEntry | null) ?? (shown?.id === id ? shown : null)))
      .finally(() => setLoading(false))
  }, [id])

  // A session logged from the Log dialog changes the entry from outside this page.
  useEffect(() => {
    load()
    window.addEventListener(ENTRIES_CHANGED_EVENT, load)
    return () => window.removeEventListener(ENTRIES_CHANGED_EVENT, load)
  }, [load])

  if (loading) return <div className="page muted" aria-busy="true">Loading…</div>
  if (!entry) return (
    <div className="page medium">
      <div className="empty">
        <h1 className="empty-title">That entry is not here</h1>
        <p>It may have been deleted, or the link is missing part of its address.</p>
        <div className="empty-actions"><button type="button" className="btn" onClick={() => router.push('/dashboard')}>Go Home</button></div>
      </div>
    </div>
  )

  return <EntryDetail key={entry.id} entry={entry} onBack={() => router.push(`/${entry.hobby_category}`)} onChanged={load} />
}

export default function EntryPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }} />}>
      <EntryInner />
    </Suspense>
  )
}
