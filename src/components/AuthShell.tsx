'use client'

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

// The frame and field styles shared by the signed-out screens: sign in, request
// a reset link, and choose a new password.

const gridBg: React.CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none',
  backgroundImage:
    'linear-gradient(var(--border-dim) 1px, transparent 1px), linear-gradient(90deg, var(--border-dim) 1px, transparent 1px)',
  backgroundSize: '40px 40px', opacity: 0.25,
}

// A password field with a show/hide switch. Typing a password blind on a phone
// keyboard is where most failed sign-ins come from, and a second "confirm"
// field only doubles the typing; being able to look is the better check.
// The switch is a real toggle button (aria-pressed), and it never submits.
export function PasswordInput({ style, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <div style={{ position: 'relative', marginBottom: style?.marginBottom }}>
      <input {...props} className="input" type={shown ? 'text' : 'password'} spellCheck={false} autoCapitalize="none"
        style={{ minHeight: 46, fontSize: 16, ...style, marginBottom: 0, paddingRight: 48 }} />
      <button type="button" className="btn btn-ghost btn-icon" aria-label="Show password" aria-pressed={shown} onClick={() => setShown((v) => !v)}
        style={{ position: 'absolute', top: 3, right: 3, bottom: 3, minHeight: 0 }}>
        {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  )
}

export function AuthMessage({ message }: { message: { kind: 'error' | 'info'; text: string } | null }) {
  if (!message) return null
  const error = message.kind === 'error'
  return (
    <p role={error ? 'alert' : 'status'}
      style={{ fontSize: 14, lineHeight: 1.5, margin: '0 0 16px', padding: '10px 12px', color: error ? 'var(--danger)' : 'var(--success)', background: error ? 'color-mix(in srgb, #f15959 12%, transparent)' : 'color-mix(in srgb, #22c55e 12%, transparent)' }}>
      {message.text}
    </p>
  )
}

// The chamfered panel the auth forms sit in, on its own so the landing page can
// place a form without the full-screen shell around it.
export function AuthCard({ children }: { children: React.ReactNode }) {
  return <div className="card chamfer" style={{ padding: 24, ['--cut-line' as string]: 'var(--border-strong)', borderColor: 'var(--border-strong)' } as React.CSSProperties}>{children}</div>
}

// Full-screen frame for an auth step that stands alone (choosing a new password
// after a reset link).
export default function AuthShell({ tagline, children }: { tagline: string; children: React.ReactNode }) {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, position: 'relative' }}>
      <div aria-hidden="true" style={gridBg} />
      <div style={{ width: '100%', maxWidth: 420, position: 'relative', zIndex: 1 }}>
        <div style={{ marginBottom: 24 }}>
          <h1 translate="no" style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, color: 'var(--text-hi)', margin: 0 }}>HOBBYLOG</h1>
          <p style={{ fontSize: 15, color: 'var(--text-mid)', margin: '8px 0 0', lineHeight: 1.5 }}>
            {tagline}
          </p>
        </div>
        <AuthCard>{children}</AuthCard>
      </div>
    </main>
  )
}
