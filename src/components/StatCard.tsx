'use client'

interface StatCardProps {
  label: string
  value: string | number
  /** Kept for callers; a figure card no longer carries its own colour. */
  accent?: string
  sub?: string
  index?: number
  // Printed straight after the number: "%", " mo", " days".
  suffix?: string
}

/** One figure with its label: the number big, what it counts small. */
export default function StatCard({ label, value, sub, suffix = '' }: StatCardProps) {
  const numeric = typeof value === 'number'
  return (
    <div className="card" style={{ padding: '16px 18px' }}>
      <p className="label" style={{ margin: '0 0 8px' }}>{label}</p>
      <p className="num" style={{ margin: 0, fontSize: 30, lineHeight: 1.1, color: 'var(--text-hi)' }}>
        {numeric ? value.toLocaleString(undefined, { maximumFractionDigits: 1 }) : value}
        {numeric && suffix && <span style={{ fontFamily: 'var(--font-body)', fontSize: 16, color: 'var(--text-mid)' }}>{suffix}</span>}
      </p>
      {sub && <p className="hint" style={{ marginTop: 6 }}>{sub}</p>}
    </div>
  )
}
