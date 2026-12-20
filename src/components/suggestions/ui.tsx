'use client'

import { ChevronRight } from 'lucide-react'
import { accentVar } from '@/components/ui/accent'

// Shared pieces for the suggestions and stats pages, built on the app's card,
// tag, button and bar classes.

export function Panel({ accent, title, sub, right, children, style }: {
  accent: string
  title?: string
  sub?: string
  right?: React.ReactNode
  children: React.ReactNode
  style?: React.CSSProperties
}) {
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', ...accentVar(accent), ...style }}>
      {(title || right) && (
        <div className="card-head" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
          <div style={{ minWidth: 0 }}>
            {title && <h2 className="card-title">{title}</h2>}
            {sub && <p className="hint" style={{ marginTop: 4, maxWidth: '70ch' }}>{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function Tag({ children, color = '#8691a1' }: { children: React.ReactNode; color?: string }) {
  return <span className="tag" style={accentVar(color === 'var(--text-dim)' ? '#8691a1' : color)}>{children}</span>
}

export function Btn({ children, onClick, color, disabled, filled }: {
  children: React.ReactNode
  onClick?: () => void
  color?: string
  disabled?: boolean
  filled?: boolean
}) {
  return (
    <button type="button" className={filled ? 'btn btn-accent' : 'btn'} onClick={onClick} disabled={disabled}
      style={filled && color ? accentVar(color) : undefined}>
      {children}
    </button>
  )
}

/** The "why" list under every suggestion. */
/** The two strongest reasons; the rest only repeat them. */
export function Reasons({ items, max = 2 }: { items: string[]; accent?: string; max?: number }) {
  if (items.length === 0) return null
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
      {items.slice(0, max).map((r, i) => (
        <li key={i} style={{ display: 'flex', gap: 6, fontSize: 14, color: 'var(--text-mid)', lineHeight: 1.45 }}>
          <ChevronRight size={14} aria-hidden="true" className="ink" style={{ flexShrink: 0, marginTop: 3 }} />
          <span>{r}</span>
        </li>
      ))}
    </ul>
  )
}

/** 0–1 score as a thin bar, with the number and what it is. */
export function ScoreBar({ score, accent }: { score: number; accent: string }) {
  const pct = Math.round(score * 100)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: 260, ...accentVar(accent) }} title="How strongly your own history points at this one, out of 100">
      <span className="muted small">Match</span>
      <div className="bar" aria-hidden="true" style={{ flex: 1, height: 4 }}><span style={{ width: `${pct}%` }} /></div>
      <span className="num" style={{ fontSize: 13, color: 'var(--text-mid)', minWidth: 22, textAlign: 'right' }}>{pct}</span>
    </div>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 15, color: 'var(--text-dim)', textAlign: 'center', padding: '28px 12px', margin: 0, lineHeight: 1.6 }}>{children}</p>
}

export function Cover({ url, title, accent, size = 'md', rank }: { url: string | null; title: string; accent: string; size?: 'sm' | 'md'; rank?: number }) {
  const w = size === 'sm' ? 56 : 72
  const h = size === 'sm' ? 84 : 108
  return (
    <div style={{ width: w, height: h, flexShrink: 0, background: 'var(--bg-base)', overflow: 'hidden', position: 'relative', ...accentVar(accent) }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" width={w} height={h} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" decoding="async" />
      ) : (
        <div aria-hidden="true" className="ink" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700 }}>
          {title[0]}
        </div>
      )}
      {rank != null && (
        <span className="cover-badge" style={{ top: 0, left: 0 }}>
          <span className="sr-only">Number </span>{rank}
        </span>
      )}
    </div>
  )
}

/**
 * One suggestion: cover, a heading block beside it, the reasoning, and the
 * actions. Wide, the reasoning sits beside the cover; on a phone it drops
 * underneath and gets the full width, and the actions become a row of
 * equal buttons. The layout is in globals.css (.sg-card).
 */
export function Suggestion({ accent, cover, title, tags, children, actions }: {
  accent: string
  cover: React.ReactNode
  title: React.ReactNode
  tags: React.ReactNode
  children?: React.ReactNode
  actions: React.ReactNode
}) {
  return (
    <article className="sg-card" style={accentVar(accent)}>
      <div className="sg-cover">{cover}</div>
      <div className="sg-head">
        <h3 style={{ fontSize: 16, fontWeight: 600, letterSpacing: 0, lineHeight: 1.3, color: 'var(--text-hi)', margin: '0 0 7px', overflowWrap: 'anywhere' }}>{title}</h3>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{tags}</div>
      </div>
      {children && <div className="sg-detail">{children}</div>}
      <div className="sg-actions">{actions}</div>
    </article>
  )
}
