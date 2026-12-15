import { useState } from 'react'
import { useDispatch, useStore } from 'react-redux'
import { useOutletContext } from 'react-router'
import Modal from '../../components/ui/Modal'
import { habitProgress } from './habitTracking'
import { saveHabit } from './habitsSlice'

export default function HabitProgressDialog({ habit, date, busy, onClose, onRecord }) {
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

  return <Modal title={habit.title} titleClassName="m-0 text-xl font-semibold" className="max-w-sm" onClose={() => { if (!busy) onClose() }}>
    <p className="mb-0 mt-2 text-xs text-muted">
      {new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' })}
      {' · Daily target '}{target} {unit ?? 'times'}
    </p>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-xs font-semibold">Total {unit ?? 'repetitions'}
        <input type="number" min="0" max="999999" step="0.01" required autoFocus value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="mt-1.5 min-h-10 w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 text-sm" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => setAmount((value) => Math.min(999999, Math.round((Number(value) + 1) * 100) / 100))}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">+1</button>
        <button type="button" disabled={busy || Number(amount) <= 0} onClick={() => setAmount((value) => Math.max(0, Math.round((Number(value) - 1) * 100) / 100))}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">−1</button>
        <button type="button" disabled={busy} onClick={() => setAmount(target)}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">Set to target</button>
        {recorded > 0 && <button type="button" disabled={busy} onClick={() => setAmount(0)}
          className="min-h-8 rounded-lg border border-soft px-2 text-xs hover:bg-current/5">Undo logged progress</button>}
      </div>
      {error && <p role="alert" className="text-xs text-[var(--theme-danger)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="min-h-9 rounded-lg px-2 text-xs text-muted">Cancel</button>
        <button type="submit" disabled={busy || amount === ''} className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">Save progress</button>
      </div>
    </form>
  </Modal>
}
