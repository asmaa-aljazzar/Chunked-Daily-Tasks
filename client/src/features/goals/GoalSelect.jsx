import { useI18n } from '../locale/useI18n'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import Select from '../../components/ui/Select'
import { fetchGoals, saveGoal } from '../../store/slices/goalsSlice.js'
import Modal from '../../components/ui/Modal'

export default function GoalSelect({ value, onChange, required = false, disabled = false, error, emptyLabel = 'No goal' }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const { items, status } = useSelector((state) => state.goals)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [createError, setCreateError] = useState('')
  useEffect(() => {
    if (status === 'idle') dispatch(fetchGoals())
  }, [dispatch, status])
  const available = items.filter((goal) => (!goal.is_archive && !goal.completed_at) || String(goal.id) === String(value))
  return <div>
    <label className="block text-xs font-semibold text-[var(--theme-text)]">{t('Goal')} {!required && <span className="font-normal text-muted">{t("(optional)")}</span>}
      <Select name="goal_id" value={value} onChange={(event) => event.target.value === '__new__' ? setCreating(true) : onChange(event)} required={required} disabled={disabled || status === 'loading'} className="chunked-goal-select mt-2" aria-invalid={Boolean(error)}>
        <option value="">{t(status === 'loading' ? 'Loading goals…' : required ? 'Choose a goal' : emptyLabel)}</option>
        {available.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}{goal.is_archive ? " " + uiT("(archived)") : goal.completed_at ? " " + uiT("(completed)") : ''}</option>)}
        <option value="__new__">{t("Add new goal")}</option>
      </Select>
    </label>
    {error && <p role="alert" className="mt-1 text-xs text-[var(--theme-danger)]">{error}</p>}
    {status === 'error' ? <button type="button" onClick={() => dispatch(fetchGoals())} className="mt-2 text-xs text-[var(--theme-danger)] underline">{t("Could not load goals. Retry")}</button>
      : status === 'ready' && available.length === 0 && <p className="mt-2 text-[11px] text-muted">{t("No active goals yet. You can")} <Link to="/goals" className="text-[var(--primary)] underline">{t("add a goal")}</Link> {t("anytime.")}</p>}
    {creating && <Modal title={uiT("New goal")} mascot={null} className="max-w-md" onClose={() => { if (!saving) setCreating(false) }}><form className="mt-4 grid gap-3" onSubmit={async (event) => {
      event.preventDefault(); if (!newTitle.trim() || saving) { setCreateError('Enter a goal name.'); return }
      setSaving(true); setCreateError('')
      const result = await dispatch(saveGoal({ title: newTitle.trim() }))
      if (saveGoal.fulfilled.match(result)) { const target = { value: String(result.payload.id) }; onChange({ target, currentTarget: target }); setCreating(false); setNewTitle('') }
      else setCreateError(result.payload?.message || 'Could not create the goal.')
      setSaving(false)
    }}><input data-modal-autofocus required maxLength={120} aria-label={t("Goal name")} value={newTitle} onChange={(event) => setNewTitle(event.target.value)} className="rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm" /><p className="m-0 text-xs text-muted">{t("You can add the details later in Goals.")}</p>{createError && <p role="alert" className="text-xs text-[var(--theme-danger)]">{t(createError)}</p>}<button type="submit" disabled={saving} className="focus-room__primary justify-self-end">{t("Create goal")}</button></form></Modal>}
  </div>
}
