import { useId, useRef, useState } from 'react'
import { useI18n } from '../../features/locale/useI18n'
const identity = (value) => value

export default function SearchableSelect({ label, options, value, onChange, disabled, placeholder = 'Search…', getOptionLabel = identity }) {
  const { t } = useI18n()
  const id = useId()
  const list = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const filtered = options.filter((option) => [option, getOptionLabel(option)].some((name) => name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  const matches = filtered.slice(0, 100)
  const highlighted = Math.min(active, Math.max(0, matches.length - 1))

  function choose(option) {
    onChange(option)
    setOpen(false)
  }

  return <div className="relative min-w-0 text-xs font-medium">
    <label htmlFor={id}>{label}</label>
    <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-list`}
      aria-activedescendant={open && matches.length ? `${id}-${highlighted}` : undefined}
      autoComplete="off" disabled={disabled} dir="auto" value={open ? query : getOptionLabel(value)} placeholder={open ? placeholder : getOptionLabel(value) || placeholder}
      onFocus={() => { setQuery(''); setActive(0); setOpen(true) }} onBlur={() => setOpen(false)}
      onClick={() => { if (!open) { setQuery(''); setActive(0); setOpen(true) } }}
      onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true) }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { if (open) event.stopPropagation(); setOpen(false); return }
        if (event.key === 'Enter' && open) {
          event.preventDefault()
          if (matches.length) choose(matches[highlighted])
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          setOpen(true)
          const next = Math.max(0, Math.min(matches.length - 1, highlighted + (event.key === 'ArrowDown' ? 1 : -1)))
          setActive(next)
          list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
        }
      }}
      className="mt-1 block min-h-9 w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-2 text-xs font-normal disabled:opacity-50" />
    {open && <ul id={`${id}-list`} role="listbox" ref={list} aria-label={label}
      className="absolute z-30 mt-1 max-h-44 w-full overflow-y-auto overscroll-contain rounded-lg border border-soft bg-[var(--theme-surface)] p-1 shadow-lg">
      {matches.map((option, index) => <li key={option} id={`${id}-${index}`} role="option" aria-selected={option === value}
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}
        className={`cursor-pointer rounded-md px-2 py-2 font-normal hover:bg-[var(--theme-tint)] ${index === highlighted ? 'bg-[var(--theme-tint)]' : ''}`}><bdi>{getOptionLabel(option)}</bdi></li>)}
      {!matches.length && <li role="presentation" className="p-2 font-normal text-muted">{t('No matches')}</li>}
      {filtered.length > 100 && <li role="presentation" className="p-2 font-normal text-muted">{t('Keep typing to narrow the results.')}</li>}
    </ul>}
  </div>
}
