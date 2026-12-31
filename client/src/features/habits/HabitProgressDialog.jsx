import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import { useDispatch, useStore } from 'react-redux'
import { useOutletContext } from 'react-router'
import Modal from '../../components/ui/Modal'
import { habitProgress } from './habitTracking'
import { saveHabit } from '../../store/slices/habitsSlice.js'

export default function HabitProgressDialog({ habit, date, busy, onClose, onRecord }) {
  const { t, language } = useI18n()
  const dispatch = useDispatch()
  const store = useStore()
  const { activity, celebrateActivity } = useOutletContext()
  const { amount: recorded, target, unit } = habitProgress(habit, date)
  const [amount, setAmount] = useState(recorded || '')
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    if (busy || amount === '') return
    setError(null)
    const nextAmount = Number(amount)
    const request = dispatch(saveHabit({ id: habit.id, checkIn: { date, amount: nextAmount } }))
    if (store.getState().habits.checkIns[habit.id]?.requestId === request.requestId) {
      onRecord?.({ previous: recorded, amount: nextAmount, target })
    }
    const result = await request
    if (saveHabit.fulfilled.match(result)) {
      if (nextAmount > recorded) celebrateActivity(date, activity?.completed_today)
      onClose()
    }
    else setError(result.payload?.message ?? 'Could not log progress. Try again.')
  }

  return <Modal translateTitle={false} title={habit.title} titleClassName="m-0 text-xl font-semibold" className="max-w-sm" onClose={() => { if (!busy) onClose() }}>
    <p className="mb-0 mt-2 text-xs text-muted">
      {new Date(`${date}T00:00:00Z`).toLocaleDateString(language === 'ar' ? 'ar-JO-u-ca-gregory' : 'en', { month: 'long', day: 'numeric', timeZone: 'UTC' })}
      {' · '}{t('Daily target: {target} {unit}', { target, unit: unit ?? t('times') })}
    </p>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-xs font-semibold">{t('Total {unit}', { unit: unit ?? t('repetitions') })}
        <input type="number" min="0" max="999999" step="0.01" required data-modal-autofocus value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="mt-1.5 min-h-10 w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 text-sm" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => setAmount((value) => Math.min(999999, Math.round((Number(value) + 1) * 100) / 100))}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">+1</button>
        <button type="button" disabled={busy || Number(amount) <= 0} onClick={() => setAmount((value) => Math.max(0, Math.round((Number(value) - 1) * 100) / 100))}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">−1</button>
        <button type="button" disabled={busy} onClick={() => setAmount(target)}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">{t('Set to target')}</button>
        {recorded > 0 && <button type="button" disabled={busy} onClick={() => setAmount(0)}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">{t('Undo logged progress')}</button>}
      </div>
      {error && <p role="alert" className="text-xs text-[var(--theme-danger)]">{t(error)}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="min-h-9 rounded-lg px-2 text-xs text-muted">{t('Cancel')}</button>
        <button type="submit" disabled={busy || amount === ''} className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">{t('Save progress')}</button>
      </div>
    </form>
  </Modal>
}
