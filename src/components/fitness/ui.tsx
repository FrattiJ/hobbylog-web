'use client'

import Dialog from '@/components/ui/Dialog'

// Shared bits for the fitness screens, built on the app's field, button and
// dialog classes so a workout looks like every other part of the app.

export const ACCENT = '#f25b0c' // matches HOBBY_MAP.fitness.accent

export function Label({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div className="label" style={style}>{children}</div>
}

export function Rule({ children }: { children: React.ReactNode }) {
  return (
    // A section heading, not a caption: these divide a tab into its parts.
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '32px 0 14px' }}>
      <h2 className="section-title" style={{ whiteSpace: 'nowrap' }}>{children}</h2>
      <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'var(--border-dim)' }} />
    </div>
  )
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input${className ? ` ${className}` : ''}`} />
}

export function TextArea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`textarea${className ? ` ${className}` : ''}`} style={{ minHeight: 64, ...props.style }} />
}

export function Select({ className, style, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`select${className ? ` ${className}` : ''}`} style={{ width: 'auto', ...style }} />
}

const DANGER = '#f15959'

export function Button({
  children, onClick, variant = 'ghost', accent, disabled, type = 'button', style, title,
}: {
  children: React.ReactNode
  onClick?: () => void
  /** solid: the screen's main action. ghost: a secondary button. quiet: text only. */
  variant?: 'solid' | 'ghost' | 'quiet'
  /** A red solid button is a destructive confirm. */
  accent?: string
  disabled?: boolean
  type?: 'button' | 'submit'
  style?: React.CSSProperties
  title?: string
}) {
  const kind = variant === 'solid' ? (accent === DANGER ? 'btn btn-danger-solid' : 'btn btn-primary')
    : variant === 'quiet' ? 'btn btn-ghost' : 'btn'
  return (
    <button type={type} className={kind} onClick={onClick} disabled={disabled} title={title} aria-label={title} style={style}>
      {children}
    </button>
  )
}

export function Modal({ title, onClose, children, width = 620 }: {
  title: string
  onClose: () => void
  children: React.ReactNode
  width?: number
}) {
  return <Dialog title={title} onClose={onClose} width={width}>{children}</Dialog>
}

// In-app confirmation. Deliberately not window.confirm(): that's suppressed in
// sandboxed iframes (it silently returns false, so the button appears dead) and
// it can't be styled to match the rest of the app.
export function Confirm({ title, body, confirmLabel = 'Delete', onConfirm, onCancel }: {
  title: string
  body: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog title={title} onClose={onCancel} width={420} role="alertdialog"
      footer={(
        <>
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-danger-solid" onClick={onConfirm}>{confirmLabel}</button>
        </>
      )}>
      <p style={{ margin: 0, fontSize: 15, color: 'var(--text-mid)', lineHeight: 1.6 }}>{body}</p>
    </Dialog>
  )
}

// 0 = Sunday .. 6 = Saturday, matching Date.getDay().
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <h3 className="empty-title">{title}</h3>
      {hint && <p>{hint}</p>}
      {action && <div className="empty-actions">{action}</div>}
    </div>
  )
}
