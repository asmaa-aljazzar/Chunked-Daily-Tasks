import Icon from '../../components/ui/Icon'
import { useSelector } from 'react-redux'
import { upgradePresentation } from './premiumPresentation'
import { useUpgrade } from './UpgradeContext'
import { useI18n } from '../locale/useI18n'
export default function UpgradeButton({ feature = 'Premium features', className = '', featureUnavailable = false }) {
  const upgrade = useUpgrade()
  const { t } = useI18n()
  const user = useSelector((state) => state.auth.user)
  const presentation = upgradePresentation(user, featureUnavailable)
  if (!presentation) return null
  return <button type="button" className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)] ${className}`} onClick={() => upgrade(feature)}>{presentation === 'upgrade' ? <><Icon name="crown" size={14} />{t('Try with Premium')}</> : t('Manage subscription')}</button>
}
