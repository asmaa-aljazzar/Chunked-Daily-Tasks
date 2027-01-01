import { paginationState } from './paginationState'
import Icon from './Icon'
import { useI18n } from '../../features/locale/useI18n'

export default function Pagination({ page, pageSize, totalItems, totalPages, onPageChange, label = 'Items', alwaysVisible = false, highlightNext = false, compact = false }) {
  const { t, language } = useI18n()
  const number = (value) => new Intl.NumberFormat(language === 'ar' ? 'ar-JO' : 'en').format(value)
  if (totalPages <= 1 && !alwaysVisible) return null
  const { current, lastPage, previous, next } = paginationState(page, totalPages)

  const first = totalItems === 0 ? 0 : (current - 1) * pageSize + 1
  const last = Math.min(current * pageSize, totalItems)
  const controlSize = compact ? 'size-8 pointer-coarse:size-11' : 'size-9 pointer-coarse:size-11'

  return (
    <nav aria-label={t('{label} pagination', { label })} className={`${compact ? 'mt-1 pt-1' : 'mt-3 pt-3'} flex flex-wrap items-center justify-between gap-2 border-t border-soft`}>
      <span className="text-[10px] tabular-nums text-muted">{t('{first}-{last} of {total}', { first, last, total: totalItems })}</span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onPageChange(previous)} disabled={previous === null} aria-label={t('Previous page of {label}', { label })} className={`grid ${controlSize} place-items-center rounded-full border border-soft text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:cursor-default disabled:opacity-35`}>
          <Icon name="left" size={14} className="rtl:rotate-180" />
        </button>
        <span aria-live="polite" aria-atomic="true" className="min-w-12 text-center text-[10px] tabular-nums text-muted"><span className="sr-only">{t('Page')} </span>{number(current)} / {number(lastPage)}</span>
        <button type="button" onClick={() => onPageChange(next)} disabled={next === null} aria-label={t('Next page of {label}', { label })} className={`grid ${controlSize} place-items-center rounded-full border transition-colors disabled:cursor-default disabled:opacity-35 ${highlightNext && next !== null ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)]' : 'border-soft text-[var(--primary)] hover:bg-[var(--theme-tint)]'}`}>
          <Icon name="right" size={14} className="rtl:rotate-180" />
        </button>
      </div>
    </nav>
  )
}
