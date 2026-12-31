import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import Select from '../../components/ui/Select'
import SidePanel from '../../components/ui/SidePanel'
import Icon from '../../components/ui/Icon'
import { defaultFilters } from './goalFiltering'

export default function GoalFilters({ value, onChange, includeDates = false, dateLabel = 'Date', count }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value })
  const active = Object.keys(defaultFilters).filter((key) => value[key] !== defaultFilters[key] && key !== 'query').length
  return <>
    <section aria-label={uiT("Goal filters")} className="mb-4 flex flex-wrap items-center gap-2">
      <label className="relative min-w-40 flex-1 sm:max-w-sm"><span className="sr-only">{t("Search goals")}</span><Icon name="search" size={16} className="pointer-events-none absolute start-3 top-3 text-muted" /><input type="search" value={value.query} onChange={set('query')} placeholder={t("Search goals")} className="min-h-10 w-full rounded-xl border border-soft bg-[var(--theme-surface)] py-2 pe-3 ps-9 text-xs" /></label>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-soft bg-[var(--theme-surface)] px-3 text-xs font-medium"><Icon name="sliders" size={15} />{t('Filters')}{active > 0 && <span className="rounded-full bg-[var(--primary)] px-1.5 text-[var(--theme-on-primary)]">{active}</span>}</button>
      <span role="status" className="text-[11px] text-muted">{t("{count} goals",{count})}</span>
    </section>
    {open && <SidePanel title={t("Search and filter goals")} onClose={() => setOpen(false)}><div className="mt-4 grid gap-4">
      <label className="grid gap-2 text-xs font-semibold">{t("Search goals")}<input type="search" value={value.query} onChange={set('query')} placeholder={uiT("Title or note")} className="min-h-10 rounded-xl border border-soft bg-[var(--theme-surface)] px-3 text-sm" /></label>
      <label className="grid gap-2 text-xs font-semibold">{t("Linked tasks")}<Select value={value.taskFilter} onChange={set('taskFilter')}><option value="all">{t("All goals")}</option><option value="linked">{t("With linked tasks")}</option><option value="unlinked">{t("Without linked tasks")}</option><option value="unfinished">{t("With unfinished tasks")}</option></Select></label>
      <label className="grid gap-2 text-xs font-semibold">{t("Sort by")}<Select value={value.sort} onChange={set('sort')}><option value="newest">{t("Newest first")}</option><option value="oldest">{t("Oldest first")}</option><option value="title">{t("Title A-Z")}</option></Select></label>
      {includeDates && <details open={Boolean(value.from || value.to)}><summary className="cursor-pointer text-xs font-semibold">{t(`${dateLabel} date range`)}</summary><div className="mt-3 grid gap-3"><label className="grid gap-2 text-xs">{t('From')}<input type="date" value={value.from} max={value.to || undefined} onChange={set('from')} className="min-h-10 rounded-xl border border-soft bg-[var(--theme-surface)] px-3" /></label><label className="grid gap-2 text-xs">{t('To')}<input type="date" value={value.to} min={value.from || undefined} onChange={set('to')} className="min-h-10 rounded-xl border border-soft bg-[var(--theme-surface)] px-3" /></label></div></details>}
      <div className="flex items-center justify-between gap-2"><button type="button" onClick={() => onChange({ ...defaultFilters })} className="text-xs font-medium text-[var(--primary)]">{t("Clear filters")}</button><button type="button" className="focus-room__primary" onClick={() => setOpen(false)}>{t('Show goals')} ({count})</button></div>
    </div></SidePanel>}
  </>
}
