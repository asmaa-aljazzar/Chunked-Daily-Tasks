import { useI18n } from '../locale/useI18n'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import CountUp from '../../components/ui/CountUp'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useOutletContext, useSearchParams } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import Icon from '../../components/ui/Icon'
import PageLoading from '../../components/ui/PageLoading'
import CollapsedSidebarStreak from '../../components/user/CollapsedSidebarStreak'
import SproutMascot from '../../components/user/SproutMascot'
import GoalDialog from './GoalDialog'
import GoalDetailsDialog from './GoalDetailsDialog'
import GoalDeleteDialog from './GoalDeleteDialog'
import { deleteGoal, fetchGoals, saveGoal } from './goalsSlice'
import { fetchDay, saveDayTask, selectCachedDay, clearDayMutationError, syncGoalDeletedTasks } from '../day/daySlice'
import { localDateKey } from '../day/dayData'
import TaskDialog from '../day/components/TaskDialog'
import GoalTaskIdeasDialog from '../day/components/GoalTaskIdeasDialog'

export default function GoalsLayout() {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const { celebrateGoal, goalCelebration } = useOutletContext()
  const { items: goals, status, error } = useSelector((state) => state.goals)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const writeInFlight = useRef(false)
  const day = useSelector((state) => state.day)
  const userId = useSelector((state) => state.auth.user?.id)
  const [editing, setEditing] = useModalDraft(modalDraftKey(userId, 'goals-page'), 'editing', null)
  const draftKey = modalDraftKey(userId, 'goal-task')
  const [taskGoal, setTaskGoal] = useModalDraft(draftKey, 'taskGoal', null)
  function closeTaskDraft() {
    clearModalDraft(draftKey && draftKey + ':fields')
    setTaskGoal(null)
  }
  const [ideasGoal, setIdeasGoal] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedGoal = Number(searchParams.get('goal'))
  const detailId = Number.isSafeInteger(requestedGoal) && requestedGoal > 0 ? requestedGoal : null
  function setDetailId(id) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (id == null) next.delete('goal')
      else next.set('goal', String(id))
      return next
    }, { replace: true })
  }
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [listVersion, setListVersion] = useState(0)
  const timezone=useSelector(state=>state.auth.user?.timezone)||'Asia/Amman'
  const today=localDateKey(new Date(),timezone)
  const busy = saving || day.mutationStatus === 'loading'
  useEffect(() => { dispatch(fetchGoals()) }, [dispatch])
  useEffect(() => {
    if (!taskGoal) return
    dispatch(selectCachedDay(today))
    dispatch(fetchDay(today))
  }, [dispatch, taskGoal, today])
  async function createTask(task) {
    const action = await dispatch(saveDayTask(task))
    if (saveDayTask.fulfilled.match(action)) closeTaskDraft()
  }
  async function runGoalWrite(action, showError = true) {
    if (writeInFlight.current) return null
    writeInFlight.current = true
    setSaving(true)
    setSaveError(null)
    try {
      const result = await dispatch(action)
      if (showError && result.meta.requestStatus === 'rejected') setSaveError(result.payload)
      return result
    } finally {
      writeInFlight.current = false
      setSaving(false)
    }
  }

  function updateGoal(input, showError) {
    return runGoalWrite(saveGoal(input), showError)
  }

  async function completeGoal(goal) {
    const action = await updateGoal({ id: goal.id, completed_at: new Date().toISOString() })
    if (saveGoal.fulfilled.match(action) && action.payload.completed_now) celebrateGoal(action.payload.title)
  }
  async function removeGoal(input) {
    const action = await runGoalWrite(deleteGoal(input))
    if (deleteGoal.fulfilled.match(action)) {
      dispatch(syncGoalDeletedTasks(action.payload.tasks))
      setDetailId(null)
      setDeleteTarget(null)
    }
  }
  const counts = {
    active: goals.filter((goal) => !goal.is_archive && !goal.completed_at).length,
    completed: goals.filter((goal) => !goal.is_archive && goal.completed_at).length,
    archived: goals.filter((goal) => goal.is_archive).length,
  }
  const detailGoal = goals.find((goal) => goal.id === detailId)
  const context = { today, busy, listVersion, onUpdateGoal: updateGoal, onEdit: (goal) => { setDetailId(null); setEditing(goal) },
    onDetails: (goal) => setDetailId(goal.id), onComplete: completeGoal,
    onDelete: (goal) => { setSaveError(null); setDeleteTarget(goal) },
    onTask: (goal) => { setDetailId(null); dispatch(clearDayMutationError()); setTaskGoal(goal) }, onIdeas: (goal) => { setDetailId(null); setIdeasGoal(goal) },
    onAdd: () => setEditing('new') }
  return <div className="mx-auto max-w-[1070px] px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">{t("Goals")}</h1>
        <CollapsedSidebarStreak />
        <SproutMascot reactionId={goalCelebration?.id} mood={goalCelebration ? 'party' : 'idle'} />
      </div>
      <button type="button" onClick={() => setEditing('new')} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50"><Icon name="plus" size={15} />{t("Add goal")}</button>
    </header>
    <nav aria-label="Goal sections" className="mb-5 flex flex-wrap gap-2">{[
      { to: '/goals', label: 'In progress', count: counts.active }, { to: '/goals/completed', label: 'Completed', count: counts.completed }, { to: '/goals/archived', label: 'Archived', count: counts.archived },
    ].map((item) => <NavLink key={item.to} to={item.to} end className={({ isActive }) => `inline-flex min-h-10 items-center gap-2 border-b-2 px-3 py-2 text-xs font-medium no-underline ${isActive ? 'border-[var(--primary)] text-[var(--theme-text)]' : 'border-transparent text-muted hover:border-[var(--theme-control-border)] hover:text-[var(--primary)]'}`}>{t(item.label)}<span className="text-[10px] tabular-nums text-muted"><CountUp value={item.count} /></span></NavLink>)}</nav>
    {(error || saveError || day.mutationError) && <p role="alert" className="mb-4 rounded-xl bg-[var(--theme-danger-tint)] p-3 text-xs text-[var(--theme-danger)]">{error?.message ?? saveError?.message ?? day.mutationError?.message}{status === 'error' && <button type="button" onClick={() => dispatch(fetchGoals())} className="ml-2 underline">{t("Retry")}</button>}</p>}
    {status === 'loading' && goals.length === 0 ? <PageLoading label="Loading your goals" compact /> : <Outlet context={context} />}
    {detailGoal && <GoalDetailsDialog key={detailGoal.id} goal={detailGoal} busy={busy} onClose={() => setDetailId(null)} onEdit={context.onEdit} onTask={context.onTask} onIdeas={context.onIdeas} onComplete={completeGoal} onDelete={context.onDelete} />}
    {editing && <GoalDialog key={editing.id ?? 'new'} goal={editing === 'new' ? null : editing} saving={saving} onSave={updateGoal} onClose={() => { setEditing(null); setListVersion((value) => value + 1) }} />}
    {taskGoal && <TaskDialog draftKey={draftKey && draftKey + ':fields'} initialGoalId={taskGoal.id} chunks={day.activeDayStructure?.chunks ?? []} date={today} onClose={() => { if (!busy) closeTaskDraft() }} onSave={createTask} isSaving={day.mutationStatus === 'loading'} error={day.mutationError} />}
    {ideasGoal && <GoalTaskIdeasDialog date={today} initialGoalId={ideasGoal.id} onClose={() => setIdeasGoal(null)} />}
    {deleteTarget && <GoalDeleteDialog goal={deleteTarget} goals={goals} busy={saving} error={saveError}
      onCancel={() => { setDeleteTarget(null); setSaveError(null) }} onDelete={removeGoal} />}
  </div>
}
