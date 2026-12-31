import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useSelector } from 'react-redux'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import api from '../../api'
import { dayRequestError } from '../day/dayApi'

function readEnergy(key) {
  try {
    const cached = JSON.parse(sessionStorage.getItem(key))
    if (!cached?.date || !['low', 'steady', 'high'].includes(cached.energy)) return ''
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: cached.timezone, dateStyle: 'short' }).format(new Date())
    return today === cached.date ? cached.energy : ''
  } catch {
    return ''
  }
}

function rememberEnergy(key, { date, energy, timezone }) {
  try { sessionStorage.setItem(key, JSON.stringify({ date, energy, timezone })) } catch { /* Keep the current form usable. */ }
}

export default function HabitCoachingDialog({ onClose, onSave, onEnergyChange, onFreeze, embedded = false, energyAction }) {
  const {t:uiT} = useUiI18n()

  const userId = useSelector((state) => state.auth.user?.id)
  const cacheKey = `chunked:energy:${userId}`
  const [checkIn, setCheckIn] = useState(null)
  const [energy, setEnergy] = useState(() => readEnergy(cacheKey))
  const [tip, setTip] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const [attempt, retry] = useState(0)
  const energyEdited = useRef(false)
  const [energyFailed, setEnergyFailed] = useState(false)
  const readRequest = useRef(null)
  const energySave = useRef(null)
  const [energyPending, setEnergyPending] = useState(false)

  function chooseEnergy(value) {
    readRequest.current?.abort()
    energyEdited.current = true
    setEnergy(value)
    setSaved(false)
    setError(null)
    setEnergyFailed(false)
    setEnergyPending(true)
    const previous = energySave.current
    const request = Promise.resolve(previous).catch(() => {}).then(async () => {
      const { data } = await api.put('/api/habits/energy', { energy: value || null }, { timeout: 10000 })
      rememberEnergy(cacheKey, data)
      return data
    })
    energySave.current = request
    onEnergyChange?.(value, request)
    request.then((data) => {
      if (energySave.current !== request) return
      setCheckIn(data)
      setSaved(true)
    }).catch((failure) => {
      if (energySave.current === request) {
        setEnergyFailed(true)
        setError(dayRequestError(failure, 'Could not save your energy. Try again.').message)
      }
    }).finally(() => {
      if (energySave.current === request) setEnergyPending(false)
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    readRequest.current = controller
    api.get('/api/habits/energy', { signal: controller.signal, timeout: 8000 }).then(({ data }) => {
      if (controller.signal.aborted) return
      setCheckIn(data)
      if (!energyEdited.current) rememberEnergy(cacheKey, data)
      if (!energyEdited.current) setEnergy(data.energy ?? '')
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(dayRequestError(failure, 'Could not load your check-in.').message)
    })
    return () => controller.abort()
  }, [attempt, cacheKey])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy('asking')
    setError(null)
    setTip(null)
    try {
      if (energySave.current) await energySave.current
      onSave()
      const { data } = await api.post('/api/habits/advice', {}, { timeout: 45000 })
      setTip(data.tip)
    } catch (failure) {
      setError(failure.response?.data?.message ?? dayRequestError(failure, 'Could not get advice. Try again.').message)
    } finally {
      setBusy(null)
    }
  }

  const feedback = <>
    {tip && <p role="status" className="rounded-lg bg-[var(--theme-tint)] p-3 text-sm">{tip}</p>}
    {energyPending ? <p role="status" className="text-xs text-muted">{uiT("Saving energy…")}</p>
      : saved && <p role="status" className="text-sm text-muted">{uiT("Check-in saved.")}</p>}
    {error && <p role="alert" className="text-xs text-[var(--theme-danger)]">{error}{(energyFailed || !checkIn) && <button type="button" className="ms-2 underline"
      onClick={() => { if (energyFailed) chooseEnergy(energy); else { setError(null); retry((value) => value + 1) } }}>{uiT("Retry")}</button>}</p>}
  </>

  if (embedded) return <section aria-labelledby="reflection-energy" className="reflection-energy">
      <h2 id="reflection-energy" className="m-0 text-sm font-semibold">{uiT("Energy today")}</h2>
      <div role="group" aria-label={uiT("Energy today")} className="reflection-energy-options">
        {[['low', 'Low'], ['steady', 'Steady'], ['high', 'High']].map(([value, label]) => <button
          key={value} type="button" aria-pressed={energy === value} disabled={Boolean(busy)}
          onClick={() => chooseEnergy(energy === value ? '' : value)}
          className="min-h-9 rounded-md px-1 text-xs hover:bg-[var(--theme-tint)] aria-pressed:bg-[var(--theme-tint-strong)] aria-pressed:font-semibold">
          {label}
        </button>)}
      </div>
      {energyAction}
      <div className="reflection-energy-feedback">{feedback}</div>
    </section>

  return <Modal title={uiT("Habit check-in")} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-xs font-semibold">{uiT("Energy today")}<Select aria-label={uiT("Energy today")} value={energy} onChange={(event) => chooseEnergy(event.target.value)}
          className="mt-2 min-h-10 w-full text-sm" disabled={Boolean(busy)}>
          <option value="">{uiT("Choose energy (optional)")}</option><option value="low">{uiT("Low")}</option>
          <option value="steady">{uiT("Steady")}</option><option value="high">{uiT("High")}</option>
        </Select>
      </label>
      <Link to="/reflections" className="text-sm font-semibold text-[var(--theme-ink)] underline">{uiT("Open Reflections")}</Link>
      <div className="flex flex-wrap items-center gap-2">
        <p className="m-0 text-xs text-muted">{uiT("Low energy lets you use an available freeze.")}</p>
        {energy === 'low' && onFreeze && <button type="button" onClick={onFreeze} className="rounded-lg border border-soft bg-[var(--theme-tint)] px-2 py-1 text-xs font-semibold">{uiT("❄ Freeze today")}</button>}
      </div>
      {feedback}
      <div className="flex flex-wrap justify-end gap-2">

        <button type="submit" value="ask" disabled={Boolean(busy)}
          className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">
          {busy === 'asking' ? uiT("Getting advice…") : uiT("Ask AI")}
        </button>
      </div>
    </form>
  </Modal>
}
