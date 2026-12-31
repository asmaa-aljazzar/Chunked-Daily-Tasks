import { useI18n } from '../../features/locale/useI18n'
import { useEffect, useState } from 'react'
import api from '../../api'
import Icon from '../../components/ui/Icon'



export default function ReflectionCalendar({ initialMonth, onChoose }) {
  const {t:uiT} = useI18n()

  const { t,language } = useI18n()
  const locale=language==='ar'?'ar-JO-u-ca-gregory':'en'
  const weekdays=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,0,4+i))))
  const [month, setMonth] = useState(initialMonth)
  const [days, setDays] = useState(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const first = new Date(`${month}-01T00:00:00Z`)
  const label = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()

  useEffect(() => {
    const request = new AbortController()
    api.get('/api/reflections/calendar', { params: { month }, signal: request.signal, timeout: 10000 })
      .then(({ data }) => setDays({ month, data }))
      .catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [month, retry])

  function move(offset) {
    setError(false)
    first.setUTCMonth(first.getUTCMonth() + offset)
    setMonth(first.toISOString().slice(0, 7))
  }

  return <section className="reflection-calendar" aria-label={uiT("Choose a reflection date")}>
    <div className="reflection-calendar-heading">
      <button type="button" onClick={() => move(-1)} aria-label={uiT("Previous month")}><Icon name="left" /></button>
      <strong aria-live="polite">{label}</strong>
      <button type="button" onClick={() => move(1)} aria-label={uiT("Next month")}><Icon name="right" /></button>
    </div>
    <div className="reflection-calendar-grid">
      {weekdays.map((day) => <abbr title={day} key={day}>{day}</abbr>)}
      {Array.from({ length }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`
        const saved = days?.month === month && days.data.includes(date)
        return <button type="button" key={date} disabled={days?.month !== month} data-saved={saved || undefined} onClick={() => onChoose(date, saved)}
          style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}
          aria-label={`${label} ${i + 1}${saved ? ', has reflections' : ''}`}>{i + 1}</button>
      })}
    </div>
    {error && <p role="alert">{uiT("Could not load this month.") + " "}<button type="button" onClick={() => { setError(false); setRetry((value) => value + 1) }}>{t("Retry")}</button></p>}
  </section>
}
