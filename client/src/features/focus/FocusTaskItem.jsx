import { useI18n as useUiI18n } from '../locale/useI18n'
import { useId, useRef } from 'react'
import Icon from '../../components/ui/Icon'
import TaskStepCheckbox from '../day/components/TaskStepCheckbox'

export default function FocusTaskItem({ task, pending, completed, busy, shining, onToggle, onShineEnd, onEdit, dragProps, dropProps, onStepMove, extraAction }) {
  const {t:uiT} = useUiI18n()

  const checkboxId = useId()
  const draggedStep = useRef(null)
  const checklist = task.checklistItems ?? []
  const stepComplete = (item) => Boolean(pending?.steps?.[item.id] ? pending.steps[item.id].completedAt : item.completedAt)
  const completedSteps = checklist.filter(stepComplete).length
  const blocked = !completed && completedSteps < checklist.length
  const titleClass = `min-w-0 break-words ${completed ? 'text-muted line-through' : ''}`
  const title = <span title={task.title} className={`block line-clamp-2 group-open:line-clamp-none ${titleClass}`}>{task.title}</span>

  return <li {...dropProps} style={onEdit ? { gridTemplateColumns: 'auto auto minmax(0,1fr) auto' } : undefined} className={`focus-room__task ${shining ? 'task-shine-once' : ''}`} onAnimationEnd={(event) => {
    if (event.target === event.currentTarget) onShineEnd()
  }}>
    {dragProps && <button type="button" {...dragProps} disabled={busy} aria-label={uiT("Reorder {value1}; drag or use arrow keys", {value1: task.title})} className="cursor-grab text-muted"><Icon name="move" size={14} /></button>}
    <TaskStepCheckbox id={checkboxId} checked={completed} aria-label={uiT("Mark {value1} {value2}", {value1: task.title, value2: completed ? uiT("incomplete") : uiT("complete")})}
      title={blocked ? uiT("Complete the checklist first") : undefined} disabled={busy || Boolean(pending) || blocked}
      onChange={(event) => onToggle(task, event.target.checked, event.currentTarget)} />
    {checklist.length || task.title.length > 60 ? <details className="group min-w-0">
      <summary className="cursor-pointer list-none rounded-md focus-visible:outline-2 focus-visible:outline-[var(--primary)] [&::-webkit-details-marker]:hidden">
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">{title}</span>
          {!checklist.length && <Icon name="chevron-down" size={16} className="mt-0.5 shrink-0 text-[var(--theme-ink)] transition-transform group-open:rotate-180" />}
        </span>
        {checklist.length > 0 && <span className="mt-1.5 inline-flex items-center gap-2 rounded-md bg-[var(--theme-tint)] px-2 py-1 text-[11px] font-medium text-[var(--theme-ink)]">
          <Icon name="chevron-down" size={15} className="shrink-0 transition-transform group-open:rotate-180" />
          <span className="group-open:hidden">{uiT("Show steps")}</span>
          <span className="hidden group-open:inline">{uiT("Hide steps")}</span>
          <span className="font-normal tabular-nums text-muted">{completedSteps}/{checklist.length}</span>
        </span>}
      </summary>
      {checklist.length > 0 && <ul className="focus-room__checklist max-h-48 overflow-y-auto overscroll-contain" aria-label={uiT("Checklist for {value1}", {value1: task.title})}>
        {checklist.map((item, index) => <li key={item.id} className="flex items-start gap-1" onDragOver={(event) => { if (draggedStep.current !== null) { event.preventDefault(); event.stopPropagation() } }} onDrop={(event) => { if (draggedStep.current !== null) { event.preventDefault(); event.stopPropagation(); onStepMove?.(draggedStep.current, index); draggedStep.current = null } }}>
          {onStepMove && <button type="button" draggable={!busy} disabled={busy} aria-label={uiT("Move step {value1}; drag or use arrow keys", {value1: index + 1})} className="cursor-grab text-muted" onDragStart={(event) => { event.stopPropagation(); draggedStep.current = index; event.dataTransfer.setData('text/plain', `step:${item.id}`); const row = event.currentTarget.closest('li'); if (row) event.dataTransfer.setDragImage(row, 12, 12) }} onDragEnd={() => { draggedStep.current = null }} onKeyDown={(event) => { if (['ArrowUp', 'ArrowDown'].includes(event.key)) { event.preventDefault(); onStepMove(index, index + (event.key === 'ArrowUp' ? -1 : 1)) } }}><Icon name="move" size={12} /></button>}
          <label className="flex items-start gap-2">
            <TaskStepCheckbox checked={stepComplete(item)} disabled={busy || Boolean(pending)}
              onChange={(event) => onToggle(task, event.target.checked, event.currentTarget, item)} />
            <span className={`min-w-0 break-words leading-relaxed ${stepComplete(item) ? 'text-muted line-through' : ''}`}>{item.title}</span>
          </label>
        </li>)}
      </ul>}
    </details> : <label htmlFor={checkboxId} className={`min-w-0 cursor-pointer font-medium ${titleClass}`}>{title}</label>}
    {(onEdit || extraAction) && <div className="flex shrink-0 items-center gap-2">{extraAction}{onEdit && <button type="button" disabled={busy} className="text-muted" aria-label={uiT("Edit {value1}", {value1: task.title})} onClick={onEdit}><Icon name="pencil" size={15} /></button>}</div>}
  </li>
}
