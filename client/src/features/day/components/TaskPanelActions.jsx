import { useI18n } from '../../locale/useI18n'
import Icon from '../../../components/ui/Icon'

export default function TaskPanelActions({ onAdd, onSuggest, disabled }) {
  const { t } = useI18n()
  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" onClick={onAdd} disabled={disabled} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3 py-2 text-[11px] font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50"><Icon name="plus" size={13} />{t("Add task")}</button>
    <button type="button" onClick={onSuggest} disabled={disabled} className="min-h-9 rounded-lg border border-soft px-3 py-2 text-[11px] font-medium text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t("Suggest task")}</button>
  </div>
}
