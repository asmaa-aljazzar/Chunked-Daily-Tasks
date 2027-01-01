import { useI18n } from '../../locale/useI18n'
import { useState } from 'react'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'
import TaskAiSuggestion from './TaskAiSuggestion'
import { displayDate } from '../dayData'

function MoveTaskForm({ task, chunks, onMove, onUnassign, isSaving }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const currentChunkId = String(task.chunkId ?? '')
  const [chunkId, setChunkId] = useState(currentChunkId)
  function submit(event) {
    event.preventDefault()
    if (isSaving || chunkId === currentChunkId) return
    if (chunkId === '') onUnassign(task)
    else onMove(task, Number(chunkId))
  }
  return <form onSubmit={submit} className="mt-5">
    <label className="block text-xs font-semibold text-[var(--theme-text)]">{uiT("Move to")}<Select name="chunk_id" value={chunkId} onChange={(event) => setChunkId(event.target.value)} disabled={isSaving} className="mt-2">
        <option value="">{t("Unassigned")}</option>
        {chunks.map((chunk) => <option key={chunk.id} value={String(chunk.id)}>{chunk.displayName ?? chunk.name}</option>)}
      </Select>
    </label>
    <button type="submit" disabled={isSaving || chunkId === currentChunkId} className="mt-3 min-h-10 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50">{t(isSaving ? 'Moving…' : 'Move task')}</button>
  </form>
}

export default function TaskReviewDialog({ task, chunks, onClose, onMove, onRemove, onUnassign, onApplySuggestion, onTogglePin, isSaving = false, error }) {
  const { t, language, timezone } = useI18n()
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  if (!task) return null

  return (
    <Modal title={task.title} translateTitle={false} titleClassName="m-0 whitespace-pre-wrap text-xl font-semibold [overflow-wrap:anywhere]" onClose={onClose} className="max-w-md">
      {error && <p role="alert" className="mt-3 text-sm text-[var(--theme-danger)]">{t(error.message)}</p>}
      {isSaving && <p role="status" className="mt-3 text-xs text-muted">{t("Saving your changes…")}</p>}
      {task.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted [overflow-wrap:anywhere]">{task.description}</p>}
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
        <dt className="text-muted">{t("Date")}</dt><dd className="m-0">{displayDate(task.plannedDate, language, timezone)}</dd>
        <dt className="text-muted">{t("Chunk")}</dt><dd className="m-0">{chunks.find((chunk) => chunk.id === task.chunkId)?.displayName ?? task.chunkName ?? t('Unassigned')}</dd>
        <dt className="text-muted">{t("Priority")}</dt><dd className="m-0">{t({ low: 'Low', medium: 'Usual', high: 'Important' }[task.priority])}</dd>
        {task.estimatedMinutes != null && <><dt className="text-muted">{t('Estimated effort')}</dt><dd className="m-0">{t('About {minutes} min',{minutes:task.estimatedMinutes})}</dd></>}
        {task.goalTitle && <><dt className="text-muted">{t("Goal")}</dt><dd className="m-0">{task.goalTitle}</dd></>}
      </dl>
      <MoveTaskForm key={task.id} task={task} chunks={chunks} onMove={onMove} onUnassign={onUnassign} isSaving={isSaving} />
      <div className="mt-3 flex flex-wrap gap-2">
        {!task.completedAt && onTogglePin && <button type="button" disabled={isSaving} onClick={() => onTogglePin(task)} className="rounded-xl border border-soft px-4 py-3 text-xs hover:bg-current/5">{t(task.pinned ? 'Unpin task' : 'Pin until finished')}</button>}
        {!confirmingRemoval && <button type="button" onClick={() => setConfirmingRemoval(true)} disabled={isSaving} className="flex items-center justify-between rounded-xl px-4 py-3 text-start text-xs text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)] disabled:opacity-50"><span>{t("Let it go")}</span><Icon name="trash" size={14} /></button>}
      </div>
      {confirmingRemoval && <div role="alertdialog" aria-label={t('Confirm deleting {title}', { title: task.title })} className="mt-3 rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-3">
        <p className="m-0 text-xs text-[var(--theme-danger)]">{t('Delete “{title}”?', { title: task.title })}</p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" disabled={isSaving} onClick={() => setConfirmingRemoval(false)} className="min-h-9 rounded-lg px-3 text-xs text-muted hover:bg-[var(--theme-tint)]">{t("Cancel")}</button>
          <button type="button" disabled={isSaving} onClick={() => onRemove(task)} className="min-h-9 rounded-lg bg-[var(--theme-danger)] px-3 text-xs font-semibold text-[var(--theme-surface)] disabled:opacity-50">{t("Delete")}</button>
        </div>
      </div>}
      <TaskAiSuggestion task={task} chunks={chunks} onApply={onApplySuggestion} isSaving={isSaving} />
    </Modal>
  )
}
