'use client'

import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { lockScroll, fitVisibleViewport, containTouch } from './viewport'

// Every dialog in the app: a chamfered card over a dimmed page on a laptop, a
// sheet from the bottom edge on a phone (ui.css decides which). It closes on
// Escape, on the backdrop and on its close button, keeps Tab inside itself,
// stops the page behind it scrolling, and gives focus back to whatever opened
// it. Whether closing is allowed (unsaved edits) is the caller's call in
// onClose.

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Open dialogs, newest last. Only the top one answers Escape and Tab.
const stack: symbol[] = []

export default function Dialog({ title, onClose, children, footer, width = 480, lead, role = 'dialog', describedBy }: {
  title: React.ReactNode
  onClose: () => void
  children: React.ReactNode
  /** Actions along the bottom edge. */
  footer?: React.ReactNode
  width?: number
  /** Something before the title in the header, such as a back button. */
  lead?: React.ReactNode
  role?: 'dialog' | 'alertdialog'
  describedBy?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    const me = Symbol('dialog')
    stack.push(me)
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const unlock = lockScroll()
    const unfit = overlayRef.current ? fitVisibleViewport(overlayRef.current) : () => {}
    const untouch = overlayRef.current ? containTouch(overlayRef.current) : () => {}
    // A field that asked for focus (autoFocus) keeps it; otherwise the dialog
    // itself takes it, so a screen reader starts at the title.
    const node = ref.current
    if (node && !node.contains(document.activeElement)) node.focus()

    const onKey = (e: KeyboardEvent) => {
      // A confirm box opened on top handles its own keys first.
      if (e.defaultPrevented || stack[stack.length - 1] !== me || !ref.current) return
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); return }
      if (e.key !== 'Tab') return
      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
      if (items.length === 0) { e.preventDefault(); return }
      const first = items[0], last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === ref.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(me), 1)
      untouch()
      unfit()
      unlock()
      returnTo?.focus()
    }
  }, [])

  return (
    <div ref={overlayRef} className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) closeRef.current() }}>
      <div className="dialog-shadow" style={{ '--dialog-w': `${width}px` } as React.CSSProperties}>
        <div ref={ref} className="dialog chamfer" role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={describedBy} tabIndex={-1}>
          <div className="dialog-head">
            {lead}
            <h2 id={titleId} className="dialog-title">{title}</h2>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => closeRef.current()} aria-label="Close">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="dialog-body">{children}</div>
          {footer && <div className="dialog-foot">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
