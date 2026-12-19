'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { lockScroll } from './ui/viewport'

// An in-app replacement for window.confirm(). The browser's own box cannot be
// styled, says nothing about what will be lost beyond one line of text, and is
// silently suppressed inside sandboxed frames, where it returns false and makes
// the button look dead.
//
//   const confirm = useConfirm()
//   if (!(await confirm({ title: 'Delete this entry?', body: '…', confirmLabel: 'Delete', danger: true }))) return

export interface ConfirmOptions {
  title: string
  body?: string
  confirmLabel?: string
  cancelLabel?: string
  // A destructive action: the confirm button is red, and focus starts on
  // Cancel so that a stray Enter keeps things as they are.
  danger?: boolean
}

type Ask = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<Ask>(async () => false)

export function useConfirm(): Ask {
  return useContext(ConfirmContext)
}

export default function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  // Whatever had focus before the dialog opened gets it back when it closes.
  const returnTo = useRef<HTMLElement | null>(null)

  const ask = useCallback<Ask>((options) => new Promise<boolean>((resolve) => {
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setOpen({ ...options, resolve })
  }), [])

  const close = useCallback((ok: boolean) => {
    setOpen((cur) => { cur?.resolve(ok); return null })
    returnTo.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    const unlock = lockScroll()
    ;(open.danger ? cancelRef : confirmRef).current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(false) }
      // Two buttons, so trapping focus is just bouncing between them.
      if (e.key === 'Tab') {
        e.preventDefault()
        const next = document.activeElement === cancelRef.current ? confirmRef : cancelRef
        next.current?.focus()
      }
    }
    // Capture, so Escape closes this and not a dialog underneath it.
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('keydown', onKey, true); unlock() }
  }, [open, close])

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {open && (
        <div className="overlay" style={{ zIndex: 150 }} onMouseDown={(e) => { if (e.currentTarget === e.target) close(false) }}>
          <div className="dialog-shadow" style={{ '--dialog-w': '440px' } as React.CSSProperties}>
            <div className="dialog chamfer" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby={open.body ? 'confirm-body' : undefined}>
              <div className="dialog-body" style={{ padding: '22px 22px 6px' }}>
                <h2 id="confirm-title" className="dialog-title">{open.title}</h2>
                {open.body && <p id="confirm-body" style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.55, color: 'var(--text-mid)' }}>{open.body}</p>}
              </div>
              <div className="dialog-foot" style={{ borderTop: 'none', padding: '18px 22px 22px' }}>
                <button ref={cancelRef} type="button" className="btn" onClick={() => close(false)}>
                  {open.cancelLabel ?? 'Cancel'}
                </button>
                <button ref={confirmRef} type="button" className={open.danger ? 'btn btn-danger-solid' : 'btn btn-primary'} onClick={() => close(true)}>
                  {open.confirmLabel ?? 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}
