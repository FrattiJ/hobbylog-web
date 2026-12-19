'use client' // Error boundaries must be Client Components

import { useEffect } from 'react'
import { accentVar } from '@/components/ui/accent'

// Root error boundary — renders inside the layout, so the nav stays put while a
// page segment recovers. Next 16 passes `unstable_retry` (not `reset`).
export default function Error({ error, unstable_retry }: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => { console.error(error) }, [error])

  return (
    <div className="page narrow" style={{ minHeight: '70vh', display: 'flex', alignItems: 'center' }}>
      <div className="card" role="alert" style={{ width: '100%', padding: 28 }}>
        <h1 className="card-title" style={{ fontSize: 20 }}>Something broke</h1>
        <p style={{ fontSize: 15, color: 'var(--text-mid)', lineHeight: 1.6, margin: '10px 0 20px' }}>
          That view hit an unexpected error. Your data is safe. Try again, and if it keeps happening, send a note from Settings, Feedback.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => unstable_retry()}>Try Again</button>
          <button type="button" className="btn" onClick={() => { window.location.href = '/' }}>Go Home</button>
        </div>
      </div>
    </div>
  )
}
