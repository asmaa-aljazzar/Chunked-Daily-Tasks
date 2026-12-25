import { useEffect, useRef, useState } from 'react'
import SproutMascot from '../user/SproutMascot'

export function AdminDialogTitle({ id, className, children }) {
  const heading = useRef(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const dialog = heading.current.closest('dialog')
    const update = () => setOpen(dialog.open)
    const observer = new MutationObserver(update)
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] })
    update()
    return () => observer.disconnect()
  }, [])

  return <div ref={heading} className="flex items-center gap-2">
    <h2 id={id} className={className}>{children}</h2>
    {open && <SproutMascot />}
  </div>
}

export default function AdminDialog({ dialogRef, labelledBy, size, busy, onClose, children }) {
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
