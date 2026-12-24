import { useId } from 'react'
import Icon from '../../components/ui/Icon'
import TaskStepCheckbox from '../day/components/TaskStepCheckbox'

export default function FocusTaskItem({ task, pending, completed, busy, shining, onToggle, onShineEnd }) {
  const checkboxId = useId()
  const checklist = task.checklistItems ?? []
  const stepComplete = (item) => Boolean(pending?.steps?.[item.id] ? pending.steps[item.id].completedAt : item.completedAt)
  const completedSteps = checklist.filter(stepComplete).length
  const blocked = !completed && completedSteps < checklist.length
  const titleClass = `min-w-0 break-words ${completed ? 'text-muted line-through' : ''}`
  const title = <span title={task.title} className={`block line-clamp-2 group-open:line-clamp-none ${titleClass}`}>{task.title}</span>

  return <li className={`focus-room__task ${shining ? 'task-shine-once' : ''}`} onAnimationEnd={(event) => {
    if (event.target === event.currentTarget) onShineEnd()
  }}>
    <TaskStepCheckbox id={checkboxId} checked={completed} aria-label={`Mark ${task.title} ${completed ? 'incomplete' : 'complete'}`}
      title={blocked ? 'Complete the checklist first' : undefined} disabled={busy || Boolean(pending) || blocked}
      onChange={(event) => onToggle(task, event.target.checked, event.currentTarget)} />
    {checklist.length || task.title.length > 60 ? <details className="group min-w-0">
      <summary className="cursor-pointer list-none rounded-md focus-visible:outline-2 focus-visible:outline-[var(--primary)] [&::-webkit-details-marker]:hidden">
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">{title}</span>
          {!checklist.length && <Icon name="chevron-down" size={16} className="mt-0.5 shrink-0 text-[var(--theme-ink)] transition-transform group-open:rotate-180" />}
        </span>
        {checklist.length > 0 && <span className="mt-1.5 inline-flex items-center gap-2 rounded-md bg-[var(--theme-tint)] px-2 py-1 text-[11px] font-medium text-[var(--theme-ink)]">
          <Icon name="chevron-down" size={15} className="shrink-0 transition-transform group-open:rotate-180" />
          <span className="group-open:hidden">Show steps</span>
          <span className="hidden group-open:inline">Hide steps</span>
          <span className="font-normal tabular-nums text-muted">{completedSteps}/{checklist.length}</span>
        </span>}
      </summary>
      {checklist.length > 0 && <ul className="focus-room__checklist" aria-label={`Checklist for ${task.title}`}>
        {checklist.map((item) => <li key={item.id}>
          <label className="flex items-start gap-2">
            <TaskStepCheckbox checked={stepComplete(item)} disabled={busy || Boolean(pending)}
              onChange={(event) => onToggle(task, event.target.checked, event.currentTarget, item)} />
            <span className={`min-w-0 break-words leading-relaxed ${stepComplete(item) ? 'text-muted line-through' : ''}`}>{item.title}</span>
          </label>
        </li>)}
      </ul>}
    </details> : <label htmlFor={checkboxId} className={`min-w-0 cursor-pointer font-medium ${titleClass}`}>{title}</label>}
  </li>
}
