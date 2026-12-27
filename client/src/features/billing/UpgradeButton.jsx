import Icon from '../../components/ui/Icon'
import { useUpgrade } from './UpgradeContext'
import { useI18n } from '../locale/useI18n'
export default function UpgradeButton({ feature = 'Premium features', className = '' }) {
  const upgrade = useUpgrade()
  const { t } = useI18n()
  return <button type="button" className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)] ${className}`} onClick={() => upgrade(feature)}><Icon name="crown" size={14} />{t('Try with Premium')}</button>
}
