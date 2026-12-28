import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'

export default function PublicThemeToggle({ mode, onToggle }) {
  const { t } = useI18n()
  const label = t(mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')
  return <button type="button" className="public-mode-toggle" aria-label={label} title={label} onClick={onToggle}>
    <Icon name={mode === 'dark' ? 'sun' : 'moon'} size={18} />
  </button>
}
