import { useI18n } from '../../locale/useI18n'
import Icon from '../../../components/ui/Icon'
import './OverdueSign.css'

export default function OverdueSign({ count, onReview, onDismiss }) {
  const { t } = useI18n()
  return <aside aria-label={t("Overdue tasks")} className="overdue-sign">
    <div className="overdue-sign__drop">
      <div className="overdue-sign__hanger">
        <div aria-hidden="true" className="overdue-sign__ropes"><span /><span /></div>
        <div className="overdue-sign__board flex items-center gap-1">
          <button type="button" onClick={onReview} className="min-h-11 min-w-0 rounded-md px-3 text-start text-sm font-semibold hover:bg-[color-mix(in_srgb,var(--theme-on-primary)_15%,transparent)]">{t('{count} overdue tasks', { count })}</button>
          <button type="button" onClick={onDismiss} aria-label={t("Dismiss overdue sign")} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-[color-mix(in_srgb,var(--theme-on-primary)_15%,transparent)]"><Icon name="close" size={15} /></button>
        </div>
      </div>
    </div>
  </aside>
}
