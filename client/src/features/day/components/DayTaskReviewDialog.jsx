import { useI18n } from '../../locale/useI18n'
import TaskStepCheckbox from './TaskStepCheckbox'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import Modal from '../../../components/ui/Modal'
import CollapsedSidebarStreak from '../../../components/user/CollapsedSidebarStreak'
import SproutMascot from '../../../components/user/SproutMascot'
import Select from '../../../components/ui/Select'
import Icon from '../../../components/ui/Icon'
import Pagination from '../../../components/ui/Pagination'
import usePagination from '../../../hooks/usePagination'
import { suggestPlacement } from '../suggestPlacement'

const buttonBase = 'min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50'
const button = `${buttonBase} border-[var(--theme-control-border)] bg-[var(--theme-tint)] text-[var(--theme-ink)] hover:bg-[var(--theme-tint-strong)]`
const primaryButton = `${buttonBase} border-[var(--primary)] bg-[var(--primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)]`
const card = 'border border-[var(--primary)] bg-[var(--theme-tint)]'
const rowButton = 'flex w-full items-center rounded-lg px-2 py-2 text-start text-sm hover:bg-current/5 disabled:opacity-50'

function dateLabel(date, language) {
  return date ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : undefined, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : language === 'ar' ? '\u0628\u0644\u0627 \u0645\u0648\u0639\u062f' : 'Unscheduled'
}

function SeeDayLink({ date, asPage, busy }) {
  const { t, language } = useI18n()

  if (!date) return null
  const className = 'inline-flex min-h-8 items-center rounded-lg px-2 text-xs font-semibold text-[var(--primary)] no-underline hover:bg-current/5'
  return busy ? <span className={`${className} opacity-50`}>{t("See day")}</span> : <Link
    to={`/day?date=${date}&from=${asPage ? 'all-overdue' : 'overdue'}`}
    aria-label={t('See day, {date}', { date: dateLabel(date, language) })} className={className}>{t("See day")}</Link>
}

function ReviewDates({ groups, onOpen, busy, overdueReview, asPage }) {
  const { t, language } = useI18n()


  const { items, controls } = usePagination(groups, 6)
  const visible = overdueReview ? (asPage ? groups : groups.slice(0, 4)) : items
  return <>
    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
      {visible.map(([date, group]) => <li key={date ?? 'unscheduled'} className={`${card} flex min-w-0 flex-col rounded-lg`}>
        <button type="button" disabled={busy} onClick={() => onOpen(date)} className={`${rowButton} flex-1 justify-between gap-2 p-3`}>
          <span className="min-w-0">
            <span className="block font-medium">{dateLabel(date, language)}</span>
            <span className="mt-1 block text-xs text-muted">{t('{count} tasks', { count: group.length })}</span>
          </span>
          <Icon name="right" className="shrink-0 text-muted" size={14} />
        </button>
        {overdueReview && date && <div className="mx-2 mb-1 border-t border-current/10"><SeeDayLink date={date} asPage={asPage} busy={busy} /></div>}
      </li>)}
    </ul>
    {!overdueReview && <Pagination {...controls} label={t("Review dates")} />}
  </>
}

function ReviewList({ tasks, selecting, selectedIds, onSelect, onOpen, busy }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()

  const { items, controls } = usePagination(tasks, 6)
  const detailsPrefix = useId()
  const [expandedTaskId, setExpandedTaskId] = useState(null)
  return <>
    <ul className="mt-3 grid items-start gap-2 sm:grid-cols-2">
      {items.map((task) => {
        const expanded = expandedTaskId === task.id
        const detailsId = `${detailsPrefix}-${task.id}`
        const hasDetails = Boolean(task.description || task.goalTitle || task.priority === 'high')
        const summary = <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-medium [overflow-wrap:anywhere]" title={task.title}>{task.title}</span>
          <span className="mt-1 block truncate text-xs text-muted" title={task.chunkName ?? undefined}>{task.chunkName ?? t('Unassigned')}</span>
        </span>
        return <li key={task.id} className={`${card} min-w-0 rounded-lg ${selectedIds.includes(task.id) ? 'ring-1 ring-[var(--primary)]' : ''}`}>
          <div className="flex min-w-0 items-start">
            {selecting ? <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 p-3 text-sm hover:bg-current/5">
              <input type="checkbox" className="mt-1 shrink-0 accent-current" checked={selectedIds.includes(task.id)} disabled={busy} onChange={(event) => onSelect(task.id, event.target.checked)} aria-label={task.title} />
              {summary}
            </label> : <button type="button" className={`${rowButton} min-w-0 flex-1 items-start p-3`} onClick={() => onOpen(task.id)} disabled={busy}
              aria-label={t('Actions for {title}', { title: task.title })}>
              {summary}
            </button>}
            {hasDetails && <button type="button" aria-expanded={expanded} aria-controls={detailsId}
              aria-label={t(expanded ? 'Hide details for {title}' : 'Show details for {title}', { title: task.title })}
              onClick={() => setExpandedTaskId(expanded ? null : task.id)}
              className="m-1 grid size-9 shrink-0 place-items-center rounded-md text-muted hover:bg-current/10">
              <Icon name="chevron-down" size={15} className={`transition-transform motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} />
            </button>}
          </div>
          {hasDetails && <div id={detailsId} hidden={!expanded} className="mx-3 border-t border-soft py-2.5 text-xs text-muted">
            {task.description && <p className="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{task.description}</p>}
            {task.goalTitle && <p className="m-0 mt-1">{uiT("Goal:") + " "}{task.goalTitle}</p>}
            {task.priority === 'high' && <p className="m-0 mt-1">{t("Important")}</p>}
          </div>}
        </li>
      })}
    </ul>
    {!tasks.length && <p className="mt-4 text-sm text-muted">{t("No tasks to review.")}</p>}
    <Pagination {...controls} label={t("Review tasks")} />
  </>
}

function PlacementPreview({ proposals, chunks, saving, onEdit, onReject }) {
  const { t } = useI18n()

  const { items, controls } = usePagination(proposals, 5)
  if (!proposals.length) return <p className="mt-4 text-sm text-muted">{t("No suggestions to apply.")}</p>

  return <>
    <ul className="mt-3 divide-y divide-current/10">
      {items.map(({ task, chunkId }) => <li key={task.id} className="grid min-w-0 gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_auto] sm:items-center">
        <span title={task.title} className="line-clamp-2 min-w-0 text-sm [overflow-wrap:anywhere]">{task.title}</span>
        <Select aria-label={t('Destination for {title}', { title: task.title })} value={chunkId ?? ''} disabled={saving} onChange={(event) => {
          onEdit(task.id, event.target.value ? Number(event.target.value) : null)
        }}>
          <option value="">{t("Today, unassigned")}</option>
          {chunks.map((chunk) => <option key={chunk.id} value={chunk.id}>{chunk.displayName ?? chunk.name}</option>)}
        </Select>
        <button type="button" className={`justify-self-start ${button}`} aria-label={t('Reject suggestion for {title}', { title: task.title })} disabled={saving} onClick={() => onReject(task.id)}>{t("Reject")}</button>
      </li>)}
    </ul>
    <Pagination {...controls} label={t("Placement suggestions")} />
  </>
}

function ReviewActions({ currentChunk, disabled, onApply, overdueReview }) {
  const { t } = useI18n()

  const actions = [
    ...(overdueReview ? [['done', 'Mark as done']] : []),
    ['today', 'Move to today'],
    ...(currentChunk ? [['current', t('Move to {name} (current)', { name: currentChunk.displayName ?? currentChunk.name })]] : []),
    ['unschedule', 'Unschedule'],
    ['pin', 'Pin until finished'],
    ['delete', 'Delete'],
  ]
  return <div className="mt-4 grid gap-2">
    {actions.map(([action, label]) => <button key={action} type="button" className={`${rowButton} border [overflow-wrap:anywhere] ${action === 'delete' ? 'border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] text-[var(--theme-danger)]' : 'border-[var(--theme-control-border)] bg-[var(--theme-tint)] text-[var(--theme-ink)]'}`} disabled={disabled} onClick={() => onApply(action)}>{t(label)}</button>)}
  </div>
}

export default function DayTaskReviewDialog({
  title, tasks, chunks, currentChunk, today, onClose, onApply, saving, error, placementProvider = suggestPlacement,
  overdueReview = false, asPage = false, initialDate, onDateChange,
}) {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  const shortDate = new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : undefined, { dateStyle: 'medium' })
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [dialogDate, setDialogDate] = useState(initialDate)
  const openDate = onDateChange ? initialDate : dialogDate
  const setOpenDate = onDateChange ?? setDialogDate
  const [taskId, setTaskId] = useState(null)
  const [showBulkActions, setShowBulkActions] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [destinationChunk, setDestinationChunk] = useState(null)
  const [proposals, setProposals] = useState(null)
  const [suggestionStatus, setSuggestionStatus] = useState('idle')
  const [suggestionError, setSuggestionError] = useState('')
  const viewRef = useRef(null)
  const previousHeading = useRef(null)
  const selected = tasks.filter((task) => selectedIds.includes(task.id))
  const chunkNames = new Map(chunks.map(({ id, name }) => [id, name]))
  const reviewTasks = tasks.map((task) => ({ ...task, chunkName: task.chunkName ?? chunkNames.get(task.chunkId) }))
  const available = new Map(reviewTasks.map((task) => [task.id, task]))
  const activeTask = available.get(taskId)
  const preview = proposals?.filter(({ id }) => available.has(id)).map(({ id, chunkId }) => ({ task: available.get(id), chunkId }))
  const groups = new Map()
  for (const task of reviewTasks) {
    if (!groups.has(task.plannedDate)) groups.set(task.plannedDate, [])
    groups.get(task.plannedDate).push(task)
  }
  const dates = [...groups].sort(([a], [b]) => (b ?? '').localeCompare(a ?? ''))
  const showingDate = openDate !== undefined
  const visibleTasks = showingDate ? groups.get(openDate) ?? [] : reviewTasks
  const busy = saving || suggestionStatus === 'loading'
  const actionTasks = activeTask ? [activeTask] : showBulkActions && selected.length ? selected : null
  const choosingDestination = actionTasks && destinationChunk !== null
  const heading = t(preview ? 'Placement preview' : choosingDestination ? 'Move to today' : actionTasks ? (activeTask ? 'Task actions' : 'Actions for {count} selected') : showingDate ? 'Tasks' : title, { count: selected.length })
  const actionDate = activeTask?.plannedDate ?? (showingDate && actionTasks?.every((task) => task.plannedDate === openDate) ? openDate : null)
  const dateAside = showingDate && !preview && !actionTasks && (
    openDate ? <time dateTime={openDate} className="ms-auto text-end text-xs text-muted">{shortDate.format(new Date(`${openDate}T12:00:00`))}</time>
      : <span className="ms-auto text-end text-xs text-muted">{t("Unscheduled")}</span>
  )

  useEffect(() => {
    if (previousHeading.current !== null && previousHeading.current !== heading) {
      viewRef.current?.querySelector('button:not(:disabled), input:not(:disabled), select:not(:disabled)')?.focus()
    }
    previousHeading.current = heading
  }, [heading])

  async function applyAction(action, confirmed = false) {
    if (action === 'today' && !confirmed) {
      setDestinationChunk('')
      return
    }
    if (action === 'delete' && !confirmed) {
      setConfirmingDelete(true)
      return
    }
    const saved = await onApply(actionTasks.map(({ id }) => {
      switch (action) {
        case 'done': return { id, markDone: true }
        case 'delete': return { id, delete: true }
        case 'unschedule': return { id, plannedDate: null, chunkId: null, pinned: false }
        case 'pin': return { id, plannedDate: today, pinned: true, chunkId: currentChunk?.id ?? null }
        case 'current': return { id, plannedDate: today, chunkId: currentChunk.id }
        default: return { id, plannedDate: today, chunkId: chunks.find((chunk) => String(chunk.id) === destinationChunk)?.id ?? null }
      }
    }))
    if (saved) {
      if (action === 'done') toast.success(actionTasks.length === 1 ? t('Task marked as done.') : t('{count} tasks marked as done.',{count:actionTasks.length}))
      setTaskId(null)
      setShowBulkActions(false)
      setSelectedIds([])
      setConfirmingDelete(false)
      setDestinationChunk(null)
    }
  }

  async function getSuggestions(candidates) {
    setSuggestionStatus('loading')
    setSuggestionError('')
    try {
      const suggested = await placementProvider(candidates, chunks, today)
      const allowedIds = new Set(candidates.map(({ id }) => id))
      const byId = new Map()
      for (const { id, chunkId } of suggested) {
        if (allowedIds.has(id) && (chunkId === null || chunks.some((chunk) => chunk.id === chunkId))) {
          byId.set(id, { id, chunkId })
        }
      }
      setProposals([...byId.values()])
      setSuggestionStatus('idle')
    } catch (error) {
      setSuggestionError(error.response?.data?.message ?? 'Could not load AI placement suggestions. Try again.')
      setSuggestionStatus('failed')
    }
  }

  async function confirmSuggestions() {
    const saved = await onApply(preview.map(({ task, chunkId }) => ({ id: task.id, plannedDate: today, chunkId })))
    if (saved) {
      setProposals(null)
      setSelectedIds([])
    }
  }

  const suggestButton = <button type="button" className={primaryButton}
    disabled={busy || (!actionTasks && selecting && !selected.length)}
    onClick={() => getSuggestions(actionTasks ?? (selected.length ? selected : visibleTasks))}>
    {suggestionStatus === 'failed' ? uiT("Retry suggestions") : uiT("Suggest placement")}
  </button>
  const suggestionFeedback = <>
    {suggestionStatus === 'loading' && <p role="status" className="mt-3 text-sm">{t("Getting AI placement suggestions…")}</p>}
    {suggestionStatus === 'failed' && <p role="alert" className="mt-3 text-sm">{t(suggestionError)}</p>}
  </>

  const content = (
    <div ref={viewRef}>
      {error && <p role="alert" className="mt-3 text-sm">{t(error.message)}</p>}
      {saving && <p role="status" className="mt-3 text-sm text-muted">{t("Saving…")}</p>}
      {preview ? <>
        <PlacementPreview proposals={preview} chunks={chunks} saving={saving}
          onEdit={(id, chunkId) => setProposals((items) => items.map((item) => item.id === id ? { id, chunkId } : item))}
          onReject={(id) => setProposals((items) => items.filter((item) => item.id !== id))} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-soft pt-3">
          <button type="button" className={button} disabled={saving} onClick={() => setProposals(null)}>{t("Discard preview")}</button>
          <button type="button" className={primaryButton} disabled={saving || !preview.length} onClick={confirmSuggestions}>{t("Confirm and apply")}</button>
        </div>
      </> : choosingDestination ? <>
        <label className="mt-4 block text-xs font-semibold">{t("Today's chunk")}<Select className="mt-2" value={destinationChunk} disabled={saving} onChange={(event) => setDestinationChunk(event.target.value)}>
            <option value="">{t("Unassigned")}</option>
            {chunks.map((chunk) => <option key={chunk.id} value={String(chunk.id)}>{chunk.displayName ?? chunk.name}{chunk.id === currentChunk?.id ? " " + uiT("(current)") : ''}</option>)}
          </Select>
        </label>
        <div className="mt-4 flex flex-wrap justify-between gap-2">
          <button type="button" className={button} disabled={saving} onClick={() => setDestinationChunk(null)}>{t("Back to actions")}</button>
          <button type="button" className={primaryButton} disabled={saving} onClick={() => applyAction('today', true)}>
            {actionTasks.length === 1 ? uiT("Move task") : uiT("Move {value1} tasks", {value1: actionTasks.length})}
          </button>
        </div>
      </> : actionTasks ? <>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {suggestButton}
          {overdueReview && <SeeDayLink date={actionDate} asPage={asPage} busy={busy} />}
        </div>
        {suggestionFeedback}
        {confirmingDelete && <div role="alertdialog" aria-label={t("Confirm task deletion")} className="mt-3 rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-4">
          <p className="m-0 text-sm text-[var(--theme-danger)]">{uiT("Delete") + " "}{actionTasks.length === 1 ? uiT("this task") : uiT("these {value1} tasks", {value1: actionTasks.length})}{uiT("? You can undo this for 30 seconds.")}</p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className={button} disabled={busy} onClick={() => setConfirmingDelete(false)}>{t("Cancel")}</button>
            <button type="button" className={`${buttonBase} border-[var(--theme-danger)] bg-[var(--theme-danger)] text-[var(--theme-surface)]`} disabled={busy} onClick={() => applyAction('delete', true)}>{t("Delete")}</button>
          </div>
        </div>}
        {activeTask && <div className="mt-3 rounded-lg bg-current/5 p-3">
          <h3 className="whitespace-pre-wrap text-sm font-semibold [overflow-wrap:anywhere]">{activeTask.title}</h3>
          <p className="mt-1 text-xs text-muted">{chunks.find((chunk) => chunk.id === activeTask.chunkId)?.displayName ?? activeTask.chunkName ?? t('Unassigned')}</p>
          {activeTask.description && <p className="mt-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{activeTask.description}</p>}
        </div>}
        <ReviewActions currentChunk={currentChunk} disabled={busy} onApply={applyAction} overdueReview={overdueReview} />
        <button type="button" className={`mt-4 ${button}`} disabled={busy} onClick={() => {
          setTaskId(null)
          setShowBulkActions(false)
          setSuggestionStatus('idle')
        }}>{t("Back to tasks")}</button>
      </> : <>
        {visibleTasks.length > 0 && <>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-soft pb-3">
            {overdueReview && showingDate && <SeeDayLink date={openDate} asPage={asPage} busy={busy} />}
            {selecting ? <>
              <label className="flex items-center gap-2 px-1 text-xs">
                <TaskStepCheckbox checked={visibleTasks.every(({ id }) => selectedIds.includes(id))} disabled={busy} onChange={(event) => {
                  const visibleIds = new Set(visibleTasks.map(({ id }) => id))
                  const checked = event.target.checked
                  setSelectedIds((ids) => checked ? [...new Set([...ids, ...visibleIds])] : ids.filter((id) => !visibleIds.has(id)))
                }} />
                {showingDate ? uiT("Select this date") : uiT("Select all")}
              </label>
              <button type="button" className={button} disabled={busy || !selected.length} onClick={() => setShowBulkActions(true)}>{t('Actions')}{selected.length > 0 ? t(' ({count})', { count: selected.length }) : ''}</button>
              <button type="button" className={button} disabled={busy} onClick={() => { setSelecting(false); setSelectedIds([]) }}>{t("Cancel selection")}</button>
            </> : <button type="button" className={button} disabled={busy} onClick={() => setSelecting(true)}>{t("Select tasks")}</button>}
            {suggestButton}
          </div>
          {suggestionFeedback}
        </>}
        {showingDate ? <ReviewList key={openDate ?? 'unscheduled'} tasks={visibleTasks} selecting={selecting} selectedIds={selectedIds} busy={busy} onOpen={setTaskId}
          onSelect={(id, checked) => setSelectedIds((ids) => checked ? [...ids, id] : ids.filter((item) => item !== id))} />
          : dates.length ? <ReviewDates groups={dates} busy={busy} onOpen={setOpenDate} overdueReview={overdueReview} asPage={asPage} />
            : <p className="mt-4 text-sm text-muted">{t("No tasks to review.")}</p>}
        {overdueReview && showingDate && !visibleTasks.length && <div className="mt-3"><SeeDayLink date={openDate} asPage={asPage} busy={busy} /></div>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(showingDate || !asPage) && <button type="button" className={button}
            onClick={showingDate ? () => setOpenDate(undefined) : onClose} disabled={busy}>{t(showingDate ? 'Back to dates' : 'Close')}</button>}
          {overdueReview && !asPage && !showingDate && dates.length > 4 && (busy
            ? <span className={`${primaryButton} opacity-50`}>{t("View all")}</span>
            : <Link className={`${primaryButton} inline-flex items-center no-underline`} to="/day/overdue">{t("View all")}</Link>)}
        </div>
      </>}
    </div>
  )

  if (asPage) return <section className="rounded-2xl border border-soft bg-[var(--theme-surface)] p-4 sm:p-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="m-0 text-xl font-semibold">{t(heading)}</h1>
        <CollapsedSidebarStreak />
        <SproutMascot />
      </div>
      {dateAside}
    </div>
    {content}
  </section>

  return <Modal title={t(heading)} titleAside={dateAside} titleClassName="text-xl font-semibold"
    onClose={() => { if (!saving) onClose() }} className="max-w-xl">
    {content}
  </Modal>
}
