import { useI18n } from '../../locale/useI18n'
import CountUp from '../../../components/ui/CountUp'
import { useState } from 'react'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import usePagination from '../../../hooks/usePagination'
import useListReorder from '../../../hooks/useListReorder'
import Pagination from '../../../components/ui/Pagination'
import TaskStepCheckbox from './TaskStepCheckbox'

export default function TaskRow({ task, compact = false, fixedHeight = false, shining = false, selectionMode = false, selected = false, onSelect, onToggle, onToggleChecklist, onEdit, onReview, onRemove, onDuplicate, reorderHandle, reorderRow, reorderBusy, onReorderChecklist }) {
  const { t, language } = useI18n()
  const [checklistInset, setChecklistInset] = useState(null)
  const checklistItems = task.checklistItems ?? []
  const reorder = useListReorder(checklistItems.map(({ id }) => id), onReorderChecklist, reorderBusy || task.completionPending)
  const completedSteps = checklistItems.filter((item) => item.completedAt).length
  const checklistBlocked = checklistItems.length > 0 && completedSteps < checklistItems.length && !task.completedAt
  const { items: visibleSteps, controls } = usePagination(checklistItems, 3)
  return (
    <div {...reorderRow} data-task-id={task.id} data-fixed-height={fixedHeight} className={`chunked-task-row relative flex min-w-0 gap-3 rounded-xl transition-colors motion-reduce:transition-none hover:bg-[color-mix(in_srgb,var(--primary)_8%,var(--theme-surface,#fffefb))] ${fixedHeight ? 'h-[var(--task-row-height)] items-center py-1.5' : 'items-start py-3'} ${selectionMode ? 'ps-[62px]' : 'ps-[41px]'} pe-2.5 ${checklistItems.length ? 'bg-[var(--theme-surface)]' : ''} ${shining ? 'task-shine-once' : ''}`}>
      {!selectionMode && checklistItems.length > 0 && <button type="button" aria-haspopup="dialog" aria-label={t('View steps for {title}', { title: task.title })}
        onClick={(event) => {
          const chunk = event.currentTarget.closest('section')
          setChecklistInset(chunk ? window.innerWidth - chunk.getBoundingClientRect().right : 16)
        }} className="absolute inset-0 rounded-xl" />}
      {!selectionMode && <button type="button" onClick={(event) => onToggle(event.currentTarget.firstElementChild?.getBoundingClientRect())} disabled={task.completionPending || checklistBlocked} aria-label={t(checklistBlocked ? 'Complete all steps before finishing {title}' : task.completedAt ? 'Mark {title} incomplete' : 'Complete {title}', { title: task.title })} aria-pressed={Boolean(task.completedAt)} aria-busy={task.completionPending || undefined}
        className={`group/checkbox absolute rounded-xl ${checklistItems.length ? 'inset-y-0 start-0 w-[41px] disabled:pointer-events-none' : 'inset-0'}`}>
        <span aria-hidden="true" className={`absolute start-2.5 top-1/2 grid size-[19px] -translate-y-1/2 place-items-center rounded-full border transition-transform group-active/checkbox:scale-95 ${task.completedAt ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--theme-on-primary)]' : 'border-[var(--theme-control-border)] text-transparent group-hover/checkbox:border-[var(--primary)]'}`}>
          {task.completedAt && <Icon name="check" size={12} strokeWidth={2.5} />}
        </span>
      </button>}
      {selectionMode && <input type="checkbox" checked={selected} disabled={task.completionPending} onChange={(event) => onSelect(event.target.checked)}
        aria-label={t('Select {title}', { title: task.title })} className="pointer-events-auto absolute start-[10px] top-1/2 z-20 size-4 -translate-y-1/2 accent-[var(--primary)]" />}

      <div className="task-row-main pointer-events-none relative z-10 min-w-0 flex-1">
        <div className="flex items-start gap-1">
          {checklistItems.length > 0 && !selectionMode && <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center text-muted"><Icon name="chevron-right" className="rtl:rotate-180" size={15} /></span>}
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onEdit} aria-label={t('Edit {title}', { title: task.title })} disabled={task.completionPending} className="pointer-events-auto block w-fit max-w-full rounded-lg px-2 py-0.5 text-start">
              <span className={`task-row-title ${fixedHeight && checklistItems.length && task.goalTitle ? 'line-clamp-1' : 'line-clamp-2'} [overflow-wrap:anywhere] text-[13px] ${fixedHeight ? 'leading-4' : 'leading-5'} ${task.completedAt ? 'text-muted line-through decoration-[var(--theme-control-border)]' : 'text-[var(--theme-text)]'}`}>{task.title}{task.estimatedMinutes>0&&<span className="ms-2 whitespace-nowrap text-[10px] text-muted">{t('About {minutes} min',{minutes:task.estimatedMinutes})}</span>}{task.pinned && <span className="ms-2 text-[10px] text-muted">{t("Pinned")}</span>}</span>
            </button>
            {checklistItems.length > 0 && <div className="mt-1 flex items-center gap-2" aria-label={t('{completed} of {total} steps complete', { completed: completedSteps, total: checklistItems.length })}>
              <div className="flex min-w-0 flex-1 gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={checklistItems.length} aria-valuenow={completedSteps} aria-label={t("Task steps progress")}>
                {checklistItems.map((item, index) => <span key={item.id ?? index} aria-hidden="true" className={`h-1.5 min-w-0 flex-1 rounded-full ${item.completedAt ? 'bg-[var(--primary)]' : 'bg-[var(--theme-track)]'}`} />)}
              </div>
              <span className="shrink-0 text-[9px] tabular-nums text-muted"><CountUp locale={language} value={completedSteps} />/<CountUp locale={language} value={checklistItems.length} /></span>
            </div>}
          </div>
        </div>
        {task.description && !compact && <span className="mt-1 line-clamp-2 [overflow-wrap:anywhere] text-[11px] text-muted">{task.description}</span>}
        {task.goalTitle && <span className={`mt-1 text-[10px] font-medium text-[var(--primary)] ${fixedHeight ? 'line-clamp-1 leading-3' : 'block'}`}>{t('Goal:')}<bdi>{task.goalTitle}</bdi></span>}
        {checklistInset != null && checklistItems.length > 0 && <Modal eyebrow={t("Checklist")} title={task.title} translateTitle={false}
          titleClassName="mt-2 text-lg font-semibold" className="max-w-sm" rightInset={checklistInset} onClose={() => setChecklistInset(null)}>
          <p className="mb-3 mt-1 text-xs text-muted">{t('{completed} of {total} steps complete', { completed: completedSteps, total: checklistItems.length })}</p>
          <ul className="m-0 list-none space-y-1 p-0">{visibleSteps.map((item) => <li key={item.id} {...reorder.row(item.id)} className="flex items-center rounded-lg border border-soft">
            <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-start gap-2 px-3 py-2.5">
            <TaskStepCheckbox checked={Boolean(item.completedAt)} disabled={Boolean(task.pendingSteps?.[item.id] || (task.completionPending && !task.pendingSteps))}
              onChange={(event) => onToggleChecklist(item, event.target.checked, event.currentTarget.getBoundingClientRect())} aria-label={item.title} />
            <span className={`min-w-0 flex-1 text-xs ${item.completedAt ? 'text-muted line-through' : 'text-[var(--theme-text)]'}`}>{item.title}</span>
            </label>
            {reorder.enabled && <button {...reorder.handle(item.id, item.title)} className="list-reorder-handle">⋮⋮</button>}
          </li>)}</ul>
          {checklistItems.length > 3 && <Pagination {...controls} label={t('{title} steps', { title: task.title })} />}
          <button type="button" onClick={() => setChecklistInset(null)} className="mt-4 min-h-9 rounded-lg border border-soft px-3 text-xs hover:bg-current/5">{t("Close")}</button>
        </Modal>}
      </div>

      {task.priority === 'high' && <span className="task-row-priority pointer-events-none relative mt-1 shrink-0 rounded-full bg-[var(--theme-accent-tint)] px-2 py-1 text-[9px] font-medium text-[var(--theme-ink)]">{t("Important")}</span>}

      {reorderHandle && <button {...reorderHandle} className="task-row-reorder list-reorder-handle relative z-10">⋮⋮</button>}
      <div className="task-row-menu relative z-10 shrink-0"><DropdownMenu portal={compact} label={t('Options for {title}', { title: task.title })} items={[
        { label: 'Edit task', onSelect: onEdit, disabled: task.completionPending },
        { label: 'Duplicate task', icon: 'plus', onSelect: onDuplicate },
        { label: 'View details', onSelect: onReview, disabled: task.completionPending },
        { label: task.completedAt ? 'Mark as unfinished' : 'Mark as done', onSelect: onToggle, disabled: task.completionPending || checklistBlocked },
        { label: 'Delete task', icon: 'trash', danger: true, onSelect: onRemove, disabled: task.completionPending },
      ]} /></div>
    </div>
  )
}
