import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancelar', tone = 'primary', busy, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-cocoa/30 p-4 backdrop-blur-[2px] sm:items-center" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onClick={onCancel}>
      <div className="card-surface w-full max-w-sm animate-pop bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-title" className="font-display text-2xl font-bold text-cocoa">{title}</h2>
        {children && <div className="mt-3 text-cocoa-soft">{children}</div>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
          <button ref={cancelRef} className="btn-soft" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button className={tone === 'danger' ? 'btn bg-rose-500 text-white shadow-soft hover:bg-rose-600' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
            {busy ? 'Un momento…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
