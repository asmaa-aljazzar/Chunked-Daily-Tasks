import DecoratedAction from '../../features/decorations/DecoratedAction'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../../features/locale/useI18n'
import { premiumHintLabel } from '../../features/billing/premiumPresentation'
import { useUpgrade } from '../../features/billing/UpgradeContext'

export default function LockedInsights({ children }) {
  const { t } = useI18n()
  const upgrade = useUpgrade()
  return <div className="insights-page insights-page--locked">
    <div className="insight-locked">
      <div inert aria-hidden="true" className="insight-locked-preview">{children}</div>
      <div className="insight-lock-overlay">
        <div className="insight-lock-card">
          <span className="insight-lock-icon"><Icon name="crown" size={28}/></span>
          <h1>{t('Unlock your personal insights')}</h1>
          <p>{t('Discover your focus rhythm, task follow-through, habits, goals and reflections with Premium.')}</p>
          <DecoratedAction compact className="decorated-action--block" icon={<Icon name="crown" size={17}/>} onClick={() => upgrade(t('Personal Insights'))}>{premiumHintLabel('Personal Insights', t)}</DecoratedAction>
          <small>{t('Illustrative preview. Your activity stays private.')}</small>
        </div>
      </div>
    </div>
  </div>
}