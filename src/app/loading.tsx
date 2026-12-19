// Route-level loading UI, shown while a segment's code streams in on navigation.
export default function Loading() {
  return (
    <div className="page" aria-busy="true" style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span className="muted" style={{ fontSize: 14 }}>Loading…</span>
    </div>
  )
}
