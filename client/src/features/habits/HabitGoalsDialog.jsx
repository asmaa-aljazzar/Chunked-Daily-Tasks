import { useI18n as useUiI18n } from '../locale/useI18n'
import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import usePagination from '../../hooks/usePagination'
import api from '../../api'
import { dayRequestError } from '../day/dayApi'
import HabitSymbol from './HabitSymbol'
import { habitColors } from './habitTracking'

export default function HabitGoalsDialog({ habits, intention, onClose, onEditHabit, onIntentionChange }) {
  const {t:uiT} = useUiI18n()

  const [editingDirection, setEditingDirection] = useState(false)
  const [draft, setDraft] = useState(intention ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const { items, controls } = usePagination(habits, 6)

  function close() {
    if (saving) return
    if (editingDirection) setEditingDirection(false)
    else onClose()
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const { data } = await api.put('/api/habits/intention', { intention: draft.trim() || null })
      onIntentionChange(data.intention)
      setEditingDirection(false)
    } catch (failure) {
      setError(dayRequestError(failure, 'Could not save your habit goal. Try again.').message)
    } finally {
      setSaving(false)
    }
  }

  return <Modal title={editingDirection ? uiT("Overall direction") : uiT("Habit goals")} titleClassName="m-0 text-xl font-semibold"
    className={editingDirection ? 'max-w-md' : 'max-w-2xl'} onClose={close}>
    {editingDirection ? <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-xs font-semibold">{uiT("What do you want your habits to help you become?")}<textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={240} rows={3}
          placeholder={uiT("I want to become someone who wakes up early so I have quiet time to study.")}
          className="mt-2 w-full resize-y rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm font-normal" />
      </label>
      {error && <p role="alert" className="text-xs text-[var(--theme-danger)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={close} disabled={saving} className="min-h-9 rounded-lg px-3 text-xs text-muted">{uiT("Back to habit goals")}</button>
        <button type="submit" disabled={saving} className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">
          {saving ? uiT("Saving…") : uiT("Save goal")}
        </button>
      </div>
    </form> : <div className="mt-4 space-y-4">
      <div className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-soft bg-[var(--theme-tint)] p-3">
        <div className="min-w-0">
          <h3 className="m-0 text-xs font-semibold">{uiT("Overall direction")}</h3>
          {intention && <p className="mb-0 mt-1 whitespace-pre-wrap break-words text-sm">{intention}</p>}
        </div>
        <button type="button" onClick={() => { setDraft(intention ?? ''); setError(null); setEditingDirection(true) }}
          className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-current/5">
          {intention ? uiT("Edit direction") : uiT("Set direction")}
        </button>
      </div>
      {items.length ? <>
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((habit) => <li key={habit.id} style={habitColors(habit.color)}
            className="flex min-w-0 items-start gap-2 rounded-xl border border-soft bg-[var(--theme-surface)] p-3">
            <HabitSymbol symbol={habit.symbol} title={habit.title} />
            <div className="min-w-0 flex-1">
              <h3 className="m-0 break-words text-sm font-semibold">{habit.title}</h3>
              {habit.archived_at && <span className="text-[10px] text-muted">{uiT("Archived")}</span>}
              <p className="mb-0 mt-1 whitespace-pre-wrap break-words text-xs text-muted">{habit.goal || uiT("No goal set")}</p>
              {!habit.archived_at && <button type="button" onClick={() => onEditHabit(habit)}
                aria-label={uiT("{value1} goal for {value2}", {value1: habit.goal ? uiT("Edit") : 'Add', value2: habit.title})}
                className="mt-1 rounded-md py-1 text-xs font-semibold text-[var(--primary)] hover:underline">
                {habit.goal ? uiT("Edit goal") : uiT("Add goal")}
              </button>}
            </div>
          </li>)}
        </ul>
        <Pagination {...controls} label={uiT("Habit goals")} compact />
      </> : <p className="m-0 text-sm text-muted">{uiT("Add a habit to give it a goal.")}</p>}
      <button type="button" onClick={onClose} className="min-h-9 rounded-lg border border-soft px-3 text-xs hover:bg-current/5">{uiT("Close")}</button>
    </div>}
  </Modal>
}
