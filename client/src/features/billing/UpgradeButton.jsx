import Icon from '../../components/ui/Icon'
import { useSelector } from 'react-redux'
import { premiumHintLabel, upgradePresentation } from './premiumPresentation'
import { useUpgrade } from './UpgradeContext'
import { useI18n } from '../locale/useI18n'
export default function UpgradeButton({ feature = 'Premium features', className = '', featureUnavailable = false }) {
  const upgrade = useUpgrade()
  const { t } = useI18n()
  const user = useSelector((state) => state.auth.user)
  const presentation = upgradePresentation(user, featureUnavailable)
  if (!presentation) return null
  return <button type="button" className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-control-border)] bg-[var(--theme-tint)] px-3 py-2 text-start text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--theme-tint-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${className}`} onClick={() => upgrade(t(feature))}>{presentation === 'upgrade' ? <><Icon name="crown" size={14} className="shrink-0" /><span>{premiumHintLabel(feature, t)}</span></> : t('Manage subscription')}</button>
}
