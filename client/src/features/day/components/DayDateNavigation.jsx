import { useI18n } from '../../locale/useI18n'
import Icon from '../../../components/ui/Icon'
import { displayDate } from '../dayData'

export default function DayDateNavigation({ date, onChange, today, onToday }) {
  const { t, language, timezone } = useI18n()
  return (
    <div className="flex items-center gap-2">
      {today && date !== today && <button type="button" className="min-h-9 rounded-full border border-soft px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)]" onClick={onToday}>{t("Back to today")}</button>}
      <button type="button" onClick={() => onChange(-1)} aria-label={t("Previous day")} className="rounded-full border border-soft p-2 text-muted hover:bg-[var(--theme-surface)]">
        <Icon name="left" size={16} className="rtl:rotate-180" />
      </button>
      <span className="min-w-[96px] text-center text-xs font-medium">{displayDate(date, language, timezone)}</span>
      <button type="button" onClick={() => onChange(1)} aria-label={t("Next day")} className="rounded-full border border-soft p-2 text-muted hover:bg-[var(--theme-surface)]">
        <Icon name="right" size={16} className="rtl:rotate-180" />
      </button>
    </div>
  )
}
