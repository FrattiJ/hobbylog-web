'use client'

// What sits under a progressively mounted list: the element the observer
// watches, and while there is more to come, a count and a button. The button
// is how a keyboard or screen-reader user asks for the next batch, and the
// fallback where IntersectionObserver is unavailable.
export default function ListFooter({ sentinel, shown, total, done, more, noun = 'entries' }: {
  sentinel: React.RefObject<HTMLDivElement | null>
  shown: number
  total: number
  done: boolean
  more: () => void
  noun?: string
}) {
  return (
    <>
      <div ref={sentinel} aria-hidden="true" style={{ height: 1 }} />
      {!done && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, flexWrap: 'wrap', padding: '24px 0 4px' }}>
          <span role="status" className="muted" style={{ fontSize: 14 }}>
            Showing {shown.toLocaleString()} of {total.toLocaleString()} {noun}
          </span>
          <button type="button" className="btn btn-sm" onClick={more}>Show More</button>
        </div>
      )}
    </>
  )
}
