import { useLayoutEffect, useRef } from 'react'
import { useI18n } from '../../locale/useI18n'
import Icon from '../../../components/ui/Icon'
import { TASK_TITLE_MAX_LENGTH } from '../taskLimits'

export default function QuickTaskEntry({ title, onChange, onSubmit, onClose, disabled, saving }) {
  const { t } = useI18n()
  const input = useRef(null)
  useLayoutEffect(() => {
    if (input.current && !disabled) input.current.focus({ preventScroll: true })
  }, [disabled])

  return <form className="quick-task-entry flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-soft bg-[var(--theme-tint)] p-2" onSubmit={event => { event.preventDefault(); if (!disabled && title.trim()) onSubmit() }}>
    <input ref={input} aria-label={t('Task title')} placeholder={t('Enter a task title')} value={title} onChange={event => onChange(event.target.value)} maxLength={TASK_TITLE_MAX_LENGTH} required disabled={disabled}
      className="min-h-9 min-w-[8rem] flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-3 text-xs text-[var(--theme-text)] outline-none focus:border-[var(--primary)] disabled:opacity-60" onKeyDown={event => { if (event.key === 'Escape' && !disabled) { event.preventDefault(); onClose() } }} />
    <button type="submit" disabled={disabled || !title.trim()} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50"><Icon name="plus" size={14}/>{t(saving ? 'Saving.' : 'Add')}</button>
    <button type="button" disabled={disabled} aria-label={t('Close quick task entry')} onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-[var(--theme-tint-strong)] disabled:opacity-50"><Icon name="close" size={16}/></button>
  </form>
}
