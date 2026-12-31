import { useI18n } from '../../locale/useI18n'
import { useEffect, useState } from 'react'
import api from '../../../api'

export default function LocalRhythmTimesPreview({ type, saving, location, includeDuha, onIncludeDuhaChange, onPreviewChange, onEditLocation }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const [result, setResult] = useState(null)
  const [retry, setRetry] = useState(0)
  const locationKey = JSON.stringify(location)
  const requestKey = `${type}:${locationKey}:${includeDuha}:${retry}`
  useEffect(() => {
    if (!locationKey || locationKey === 'null') return
    const controller = new AbortController()
    const localTimes = { ...JSON.parse(locationKey), ...(type === 'prayer' ? { include_duha: includeDuha } : {}) }
    api.post('/api/day-structures/local-times', { type, local_times: localTimes }, { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        onPreviewChange({ ...data, location: localTimes })
        setResult({ key: requestKey })
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, error: failure.response?.data?.message || 'Could not load local times. Please try again.' })
      })
    return () => controller.abort()
  }, [type, locationKey, includeDuha, requestKey, onPreviewChange])

  if (!location) return null
  const current = result?.key === requestKey ? result : null
  return <div className="grid w-full gap-2 border-t border-soft py-2 text-xs">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-muted">{location.city}, {location.country}</span>
      <button type="button" disabled={saving} onClick={onEditLocation} className="font-medium text-[var(--primary)] underline disabled:opacity-50">{t("Edit local times")}</button>
    </div>
    {type === 'prayer' && <label className="flex items-center gap-2">
      <input type="checkbox" role="switch" checked={includeDuha} disabled={saving} onChange={(event) => onIncludeDuhaChange(event.target.checked)} className="accent-[var(--primary)]" />{uiT("Include Duha") + " "}<span className="text-[11px] text-muted">{uiT("(planning estimate: 20 minutes after sunrise)")}</span>
    </label>}
    {!current && <p role="status" className="m-0 text-muted">{t("Loading local times…")}</p>}
    {current?.error && <p role="alert" className="m-0 text-[var(--theme-danger)]">{current.error} <button type="button" disabled={saving} onClick={() => setRetry((value) => value + 1)} className="underline">{t("Retry")}</button></p>}
  </div>
}
