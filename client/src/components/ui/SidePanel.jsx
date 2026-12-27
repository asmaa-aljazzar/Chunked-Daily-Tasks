import Modal from './Modal'
import Icon from './Icon'

export default function SidePanel({ title, onClose, busy = false, children, className = '' }) {
  function close() { if (!busy) onClose() }
  return <Modal title={title} titleClassName="m-0 text-xl font-semibold" rightInset={0} className={`focus-media__drawer ${className}`} onClose={close}
    titleAside={<button type="button" disabled={busy} aria-label={`Close ${title}`} onClick={close}
      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-[var(--theme-tint)] disabled:opacity-50"><Icon name="close" size={17} /></button>}>
    {children}
  </Modal>
}
