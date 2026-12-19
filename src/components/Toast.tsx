'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { X, AlertTriangle, CheckCircle2, Info } from 'lucide-react'

type ToastKind = 'error' | 'success' | 'info'
interface Toast { id: number; message: string; kind: ToastKind }

interface ToastApi {
  toast: (message: string, kind?: ToastKind) => void
  error: (message: string) => void
  success: (message: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

// useToast is safe to call anywhere under <ToastProvider>. If somehow used
// outside one, it degrades to no-ops rather than throwing.
export function useToast(): ToastApi {
  return useContext(ToastContext) ?? { toast: () => {}, error: () => {}, success: () => {} }
}

const KINDS: Record<ToastKind, { color: string; Icon: typeof Info }> = {
  error: { color: 'var(--danger)', Icon: AlertTriangle },
  success: { color: 'var(--success)', Icon: CheckCircle2 },
  info: { color: 'var(--text-mid)', Icon: Info },
}

function ToastRow({ t, onClose }: { t: Toast; onClose: () => void }) {
  const { color, Icon } = KINDS[t.kind]
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    timer.current = setTimeout(onClose, 4500)
    return () => clearTimeout(timer.current)
  }, [onClose])
  return (
    <div role={t.kind === 'error' ? 'alert' : 'status'} className="toast">
      <Icon size={16} aria-hidden="true" style={{ color, flexShrink: 0, marginTop: 2 }} />
      <span>{t.message}</span>
      <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Dismiss" style={{ marginTop: -6, marginRight: -6 }}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const remove = useCallback((id: number) => setToasts((cur) => cur.filter((t) => t.id !== id)), [])
  const push = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = nextId.current++
    setToasts((cur) => [...cur, { id, message, kind }])
  }, [])

  const api = useRef<ToastApi>({
    toast: push,
    error: (m: string) => push(m, 'error'),
    success: (m: string) => push(m, 'success'),
  })
  // keep closures pointing at the latest push (push identity is stable anyway)
  api.current.toast = push
  api.current.error = (m: string) => push(m, 'error')
  api.current.success = (m: string) => push(m, 'success')

  return (
    <ToastContext.Provider value={api.current}>
      {children}
      <div className="toasts">
        {toasts.map((t) => <ToastRow key={t.id} t={t} onClose={() => remove(t.id)} />)}
      </div>
    </ToastContext.Provider>
  )
}
