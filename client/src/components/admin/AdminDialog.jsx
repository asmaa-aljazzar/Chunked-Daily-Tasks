import { useEffect } from 'react'
import { focusInitialModalField } from '../ui/modalInitialFocus'

export function AdminDialogTitle({ id, className, children }) {
  return <div className="flex items-center gap-2">
    <h2 id={id} className={className}>{children}</h2>
  </div>
}

export default function AdminDialog({ dialogRef, labelledBy, size, busy, onClose, children }) {
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const focusWhenOpened = () => {
      if (dialog.open) focusInitialModalField(dialog)
    }
    const observer = new MutationObserver(focusWhenOpened)
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] })
    focusWhenOpened()
    return () => observer.disconnect()
  }, [dialogRef])
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      closedby={busy ? 'none' : 'any'}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
      onClose={onClose}
      className={'plan-edit-dialog m-auto max-h-[90dvh] w-11/12 overflow-y-auto rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-6 text-[var(--admin-text)] shadow-xl backdrop:bg-black/45 ' + size}
    >
      {children}
    </dialog>
  )
}
