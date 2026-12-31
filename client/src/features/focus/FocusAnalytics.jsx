import { useI18n } from '../locale/useI18n'
import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import api from '../../api'
import { syncFocusHistory } from './focusHistory'

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60)
  if (seconds > 0 && minutes === 0) return '<1 min'
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export default function FocusAnalytics() {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const [totals, setTotals] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      await syncFocusHistory(userId).catch(() => {})
      if (controller.signal.aborted) return
      try {
        const { data } = await api.get('/api/focus-history', { signal: controller.signal })
        if (!controller.signal.aborted) { setTotals(data); setError(false) }
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    load()
    return () => controller.abort()
  }, [userId, attempt])

  return <section aria-labelledby="focus-time-title" className="mt-6 rounded-2xl border border-soft bg-[var(--theme-surface)] p-4">
    <h2 id="focus-time-title" className="m-0 text-sm font-semibold">{t('Focus time')}</h2>
    {error && <p role="alert">{uiT("Couldn’t load focus time.") + " "}<button type="button" className="underline" onClick={() => { setError(false); setAttempt(attempt + 1) }}>{t("Retry")}</button></p>}
    {!totals && !error && <p role="status" className="text-sm text-muted">{uiT("Loading focus time…")}</p>}
    {totals && <dl className="mb-0 mt-3 grid grid-cols-3 gap-3">
      {Object.entries({ week: 'This week', month: 'This month', year: 'This year' }).map(([range, label]) =>
        <div key={range}><dt className="text-xs text-muted">{t(label)}</dt><dd className="m-0 mt-1 text-lg font-semibold tabular-nums">{formatDuration(totals[range])}</dd></div>)}
    </dl>}
  </section>
}
