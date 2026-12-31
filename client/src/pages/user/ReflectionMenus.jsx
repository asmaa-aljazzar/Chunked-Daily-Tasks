import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import DropdownMenu from '../../components/ui/DropdownMenu'
import Icon from '../../components/ui/Icon'

export function ToolMenu({ label, value, choices, onChoose, disabled, menuClassName }) {


  return <DropdownMenu label={label} portal={Boolean(menuClassName)} portalAlign="left" menuClassName={menuClassName}
    triggerClassName="reflection-tool-trigger" trigger={<>{value}<Icon name="chevron-down" size={13} /></>}
    items={Object.entries(choices).map(([key, name]) => ({ label: name, disabled, onSelect: () => onChoose(key) }))} />
}

export function PageButtons({ page, previous, next, disabled }) {
  const {t:uiT} = useUiI18n()



  return <nav className="reflection-pager" aria-label={uiT("Page navigation")}>
    <button type="button" onClick={previous} disabled={disabled || !previous} aria-label={uiT("Previous page")}>‹</button>
    <span>{page}</span>
    <button type="button" onClick={next} disabled={disabled || !next} aria-label={uiT("Next page")}>›</button>
  </nav>
}

