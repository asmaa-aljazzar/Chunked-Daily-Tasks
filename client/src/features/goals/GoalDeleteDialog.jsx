import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'

export default function GoalDeleteDialog({ goal, goals, busy, error, onCancel, onDelete }) {
  const { t } = useI18n()
  const [taskAction, setTaskAction] = useState('unassign')
  const [targetGoalId, setTargetGoalId] = useState('')
  const linkedCount = goal.tasks.length
  const alternatives = goals.filter((item) => item.id !== goal.id)

  return <Modal title="Delete this goal permanently?" titleClassName="text-xl font-semibold" className="max-w-md" onClose={() => { if (!busy) onCancel() }}>
    <p className="mt-3 text-sm text-muted">This will permanently delete <strong>{goal.title}</strong>. This cannot be undone.</p>
    {linkedCount > 0 && <fieldset className="mt-4 space-y-3 border-0 p-0" disabled={busy}>
      <legend className="text-xs font-semibold text-[var(--theme-text)]">{linkedCount} linked {linkedCount === 1 ? 'task' : 'tasks'}</legend>
      <label className="flex items-start gap-2 text-xs">
        <input type="radio" name="task-action" value="unassign" checked={taskAction === 'unassign'} onChange={() => setTaskAction('unassign')} />
        <span>Keep them and leave them unassigned.</span>
      </label>
      <label className="flex items-start gap-2 text-xs">
        <input type="radio" name="task-action" value="reassign" checked={taskAction === 'reassign'} onChange={() => setTaskAction('reassign')} disabled={alternatives.length === 0} />
        <span>Move them to another goal.</span>
      </label>
      {taskAction === 'reassign' && <Select value={targetGoalId} onChange={(event) => setTargetGoalId(event.target.value)} aria-label="Select another goal">
        <option value="">Choose a goal</option>{alternatives.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </Select>}
    </fieldset>}
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{error.message}</p>}
    <div className="mt-5 flex justify-end gap-2">
      <button type="button" disabled={busy} onClick={onCancel} className="min-h-10 rounded-lg border border-soft px-3 text-xs disabled:opacity-50">{t("Cancel")}</button>
      <button type="button" disabled={busy || (linkedCount > 0 && taskAction === 'reassign' && !targetGoalId)} onClick={() => onDelete({
        id: goal.id,
        taskAction: linkedCount ? taskAction : undefined,
        targetGoalId: taskAction === 'reassign' ? Number(targetGoalId) : null,
      })} className="min-h-10 rounded-lg bg-[var(--theme-danger)] px-3 text-xs font-semibold text-[var(--theme-surface)] disabled:opacity-50">{busy ? 'Deleting…' : 'Delete goal'}</button>
    </div>
  </Modal>
}
