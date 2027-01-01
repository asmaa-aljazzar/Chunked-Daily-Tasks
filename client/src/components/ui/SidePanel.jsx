import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import Modal from './Modal'
import Icon from './Icon'

export default function SidePanel({ title, onClose, busy = false, children, footer, className = '', contentClassName = '', keyboardAware = false }) {
  const {t:uiT} = useUiI18n()

  function close() { if (!busy) onClose() }
  return <Modal title={title} titleClassName="m-0 text-xl font-semibold" rightInset={0} className={`focus-media__drawer ${className}`} onClose={close} footer={footer} contentClassName={contentClassName} keyboardAware={keyboardAware}
    titleAside={<button type="button" disabled={busy} aria-label={uiT("Close {value1}", {value1: title})} onClick={close}
      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-[var(--theme-tint)] disabled:opacity-50"><Icon name="close" size={17} /></button>}>
    {children}
  </Modal>
}
