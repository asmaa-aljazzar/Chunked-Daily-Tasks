import { useI18n } from '../../locale/useI18n'
import Icon from '../../../components/ui/Icon'
import { displayDate } from '../dayData'

export default function DayDateNavigation({ date, onChange, today, onToday }) {
  const { t, language, timezone } = useI18n()
  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:w-auto">
      {today && date !== today && <button type="button" className="min-h-11 rounded-full border border-soft px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)]" onClick={onToday}>{t("Back to today")}</button>}
      <button type="button" onClick={() => onChange(-1)} aria-label={t("Previous day")} className="grid size-11 shrink-0 place-items-center rounded-full border border-soft text-muted hover:bg-[var(--theme-surface)]">
        <Icon name="left" size={16} className="rtl:rotate-180" />
      </button>
      <span className="min-w-[96px] text-center text-xs font-medium">{displayDate(date, language, timezone)}</span>
      <button type="button" onClick={() => onChange(1)} aria-label={t("Next day")} className="grid size-11 shrink-0 place-items-center rounded-full border border-soft text-muted hover:bg-[var(--theme-surface)]">
        <Icon name="right" size={16} className="rtl:rotate-180" />
      </button>
    </div>
  )
}
