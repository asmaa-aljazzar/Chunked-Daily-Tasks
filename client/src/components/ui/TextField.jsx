import { useId } from 'react'
import { useI18n } from '../../features/locale/useI18n'

export default function TextField({ label, id, value = '', onChange, hint, error, maxLength, className = '', ...inputProps }) {
  const { t } = useI18n()
  const generatedId = useId()
  const inputId = id ?? generatedId
  const helperId = `${inputId}-help`
  const count = value.length

  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--theme-text,#253a30)]">{label}</label>
      <input
        {...inputProps}
        dir={inputProps.dir ?? 'auto'}
        id={inputId}
        value={value}
        onChange={onChange}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        aria-describedby={hint || error ? helperId : undefined}
        className="mt-2 min-h-11 w-full rounded-xl border border-soft bg-[var(--theme-surface,#fffefb)] px-3 text-sm font-normal text-[var(--theme-text,#253a30)] outline-none focus:border-[var(--primary,#3f6e5d)] aria-invalid:border-[var(--theme-danger,#a34f43)]"
      />
      {(error || hint || maxLength != null) && <div className="mt-1 flex items-start justify-between gap-3 text-[11px] leading-4">
        <p id={helperId} className={error ? 'min-w-0 text-[var(--theme-danger,#a34f43)]' : 'min-w-0 text-muted'}>{t(error || hint)}</p>
        {maxLength != null && <span className={`shrink-0 tabular-nums ${count >= maxLength ? 'font-medium text-[var(--theme-danger,#a34f43)]' : 'text-muted'}`} aria-label={t('{count} of {max} characters', { count, max: maxLength })}>{t('{count}/{max}', { count, max: maxLength })}</span>}
      </div>}
    </div>
  )
}
