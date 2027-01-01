import DecoratedAction from '../decorations/DecoratedAction'
import api from '../../api'
import { chunkLabel } from './dayLabels'
import { quickTaskInput } from './quickTask'
import { sameDayChunkTasks } from './dayReviews'
import { useI18n } from '../locale/useI18n'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import offerTaskUndo from './offerTaskUndo'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { hasPremiumFeatureAccess } from '../billing/featureAccess'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import SessionStatus from '../../components/auth/SessionStatus'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import DayChunkSelector from './components/DayChunkSelector'
import DayChunkRail from './components/DayChunkRail.jsx'
import DayDateNavigation from './components/DayDateNavigation'
import DayHero from './components/DayHero'
import DayReminder from './components/DayReminder'
import SproutMascot, { DaySprout } from '../../components/user/SproutMascot'
import FocusChunkPanel from './components/FocusChunkPanel'
import TaskDialog from './components/TaskDialog'
import TaskReviewDialog from './components/TaskReviewDialog'
import DayTaskReviewDialog from './components/DayTaskReviewDialog'
import OverdueSign from './components/OverdueSign'
import ChunkEditorDialog from './components/ChunkEditorDialog'
import ChunkSuggestionDialog from './components/ChunkSuggestionDialog'
import DayRhythmsDialog from './components/DayRhythmsDialog'
import GoalTaskIdeasDialog from './components/GoalTaskIdeasDialog'
import RhythmSwitchDialog from './components/RhythmSwitchDialog'
import { fetchHabits } from '../../store/slices/habitsSlice.js'
import { habitOccurs, habitProgress } from '../habits/habitTracking'
import { readDateKey, shiftedDate } from './dayData'
import ChunkTimeRangeDialog from './components/ChunkTimeRangeDialog'
import { plannerClock } from './dayData'
import { chunkAtTime, remainingChunkMinutes } from './chunkTimes'
import { chooseDayStructure, clearDayMutationError, deleteDayRhythm, deleteDayTask, fetchDay, reviewDayTasks, updateDayOrder, saveDayTask, saveDayChunks, saveRhythmColor, selectCachedDay, setDayTaskCompletion, setTaskChecklistCompletion, invalidateDay } from '../../store/slices/daySlice.js'
import { loadRhythmTemplates } from './dayApi'
import { needsRhythmSetup } from './rhythmLibrary'
import useCurrentChunk from './hooks/useCurrentChunk'

const empty = []
const unassignedChunk = 'unassigned'
const allTasksView = 'all'
const reviewButton = 'rounded-full border border-soft px-3 py-1.5 text-xs hover:bg-current/5'

function scheduledHabitChunk(habit, chunks) {
  if (chunks.some(({ id }) => id === habit.chunk_id)) return habit.chunk_id
  if (!habit.planned_time) return null
  const [hours, minutes] = habit.planned_time.split(':').map(Number)
  return chunkAtTime(chunks, hours * 60 + minutes).currentChunk?.id ?? null
}

function readDismissal(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export default function Day() {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const store = useStore()
  const { celebrateActivity, celebrateTask, celebrateDay, playSound, playCheckSound, activity, navPosition = 'sidebar' } = useOutletContext()
  const { activeDayStructure, dayStructures, tasks, overdueDate, overdueTasks, unscheduledTasks, loadedDate, initialized, tasksStatus, error, mutationStatus, mutationError, pendingCompletions } = useSelector((state) => state.day)
  const userId = useSelector((state) => state.auth.user?.id)
  const premiumRhythms = useSelector(state => hasPremiumFeatureAccess(state.auth.user))
  const taskDraftKey = modalDraftKey(userId, 'day-task')
  const rhythmDraftKey = modalDraftKey(userId, 'rhythm')
  const dismissalKey = `chunked:overdue-dismissal:${userId}`
  const [dismissal, setDismissal] = useState(() => readDismissal(dismissalKey))
  const rhythmsByDate = useSelector((state) => state.day.rhythmsByDate)
  const showCountdown = useSelector(s=>s.auth.user?.show_chunk_remaining_time===true)
  const [showTimeRanges,setShowTimeRanges] = useState(false)
  const { currentChunk, previousChunk, previousDate, today, now, timezone } = useCurrentChunk(activeDayStructure?.chunks ?? empty)
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedDate = readDateKey(searchParams.get('date')) ?? today
  const displayedRhythm = selectedDate < today ? rhythmsByDate[selectedDate] ?? activeDayStructure : activeDayStructure
  const chunks = useMemo(() => (displayedRhythm?.chunks ?? empty).map((chunk) => ({ ...chunk, displayName: chunkLabel(displayedRhythm, chunk, t) })), [displayedRhythm, t])
  const reviewOrigin = searchParams.get('from')
  const reviewDate = readDateKey(searchParams.get('reviewDate')) ?? undefined
  const selectedMonth = selectedDate.slice(0, 7)
  const { items: trackedHabits, today: habitToday, month: habitMonth, error: habitsError, pending: pendingHabit, checkIns } = useSelector((state) => state.habits)
  const pendingHabitSave = Boolean(pendingHabit || Object.keys(checkIns).length)
  const lastHabitLoad = useRef(null)
  const isToday = selectedDate === today
  const remainingMinutes = showCountdown && isToday ? remainingChunkMinutes(currentChunk,plannerClock(now,timezone).minute) : null
  const refresh = isToday ? now : null
  const [focusChunkId, setFocusChunkId] = useState(null)
  const [showAdd, setShowAdd] = useModalDraft(taskDraftKey, 'showAdd', false)
  const [chunksCollapsed, setChunksCollapsed] = useState(false)
  const habitCollapseKey = 'chunked:day-habits-collapsed:' + userId
  const [habitsCollapsed, setHabitsCollapsed] = useState(() => {
    try { return localStorage.getItem(habitCollapseKey) === 'true' } catch { return false }
  })
  function toggleHabits() {
    const next = !habitsCollapsed
    setHabitsCollapsed(next)
    try { localStorage.setItem(habitCollapseKey, String(next)) } catch { /* Keep preference for this visit. */ }
  }
  const [editingTask, setEditingTask] = useModalDraft(taskDraftKey, 'editingTask', null)
  const [taskFormChunkId, setTaskFormChunkId] = useModalDraft(taskDraftKey, 'taskFormChunkId', null)
  const [reviewTask, setReviewTask] = useState(null)
  const [otherReview, setOtherReview] = useState(null)
  const showingOverdueReview = isToday && searchParams.get('review') === 'overdue'
  const dayReview = showingOverdueReview ? { kind: 'overdue' } : isToday ? otherReview : null
  const [rhythmTemplates, setRhythmTemplates] = useState(empty)
  const [rhythmTemplatesError, setRhythmTemplatesError] = useState(false)
  const [rhythmTemplatesRetry, setRhythmTemplatesRetry] = useState(0)
  const [completionError, setCompletionError] = useState(null)
  const [rhythmSwitch, setRhythmSwitch] = useState(null)
  const [pastChoice, setPastChoice] = useState(null)
  const [pastSaving, setPastSaving] = useState(false)
  const [editingRhythmId, setEditingRhythmId] = useModalDraft(rhythmDraftKey, 'editingRhythmId', null)
  const [suggestingRhythm, setSuggestingRhythm] = useState(false)
  const [newRhythmDraft, setNewRhythmDraft] = useModalDraft(rhythmDraftKey, 'newRhythmDraft', null)
  const [rhythmFilter, setRhythmFilter] = useState('all')
  const [showRhythms, setShowRhythms] = useState(() => Boolean(editingRhythmId || newRhythmDraft))
  const editingRhythm = premiumRhythms ? newRhythmDraft ?? dayStructures.find(({ id }) => id === editingRhythmId) : null
  const editingTemplate = editingRhythm && rhythmTemplates.find((template) =>
    template.key === editingRhythm.type || (editingRhythm.type === 'custom' && template.name === editingRhythm.name))
  const [ideaDestination, setIdeaDestination] = useState(null)
  const [celebration, setCelebration] = useState(null)
  const [shiningTaskId, setShiningTaskId] = useState(null)
  const shineTimer = useRef(null)
  const [sproutReaction, setSproutReaction] = useState(null)
  const [futureTaskPrompt, setFutureTaskPrompt] = useState(null)
  const movingFutureTask = Boolean(futureTaskPrompt && pendingCompletions[futureTaskPrompt.id])
  const isSaving = mutationStatus === 'loading' || pastSaving

  useEffect(() => {
    const key = `${today}/${selectedMonth}`
    if (pendingHabitSave || lastHabitLoad.current === key) return
    lastHabitLoad.current = key
    dispatch(fetchHabits(selectedMonth))
  }, [dispatch, selectedMonth, today, pendingHabitSave])
  useEffect(() => {
    if (!showRhythms || rhythmTemplates.length) return
    const controller = new AbortController()
    loadRhythmTemplates(controller.signal).then((templates) => {
      if (!controller.signal.aborted) setRhythmTemplates(templates)
    }).catch(() => {
      if (!controller.signal.aborted) setRhythmTemplatesError(true)
    })
    return () => controller.abort()
  }, [showRhythms, rhythmTemplates, rhythmTemplatesRetry])
  useEffect(() => { dispatch(selectCachedDay(selectedDate)) }, [dispatch, selectedDate])
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])
  useEffect(() => () => window.clearTimeout(shineTimer.current), [])

  useEffect(() => {
    if (isSaving) return
    const request = dispatch(fetchDay(selectedDate))
    return () => request.abort()
  }, [dispatch, isSaving, selectedDate, refresh])

  const tasksLoading = tasksStatus === 'loading' || loadedDate !== selectedDate
  const todayTasks = tasks.filter((task) => task.plannedDate === selectedDate).map((task) => {
    const chunkId = chunks.some((chunk) => chunk.id === task.chunkId) ? task.chunkId : null
    const completion = pendingCompletions[task.id]
    const pendingSteps = completion?.steps
    const checklistItems = pendingSteps ? task.checklistItems.map((item) => pendingSteps[item.id]
      ? { ...item, completedAt: pendingSteps[item.id].completedAt } : item) : task.checklistItems
    const completedAt = pendingSteps
      ? checklistItems.every((item) => item.completedAt) ? task.completedAt ?? checklistItems.at(-1)?.completedAt ?? null : null
      : completion ? completion.completedAt : task.completedAt
    return {
      ...task, chunkId,
      completedAt, checklistItems, pendingSteps,
      completionPending: Boolean(completion),
    }
  })
  const focusChunk = chunks.find((chunk) => String(chunk.id) === String(focusChunkId)) ?? (isToday ? chunks.find((chunk) => chunk.id === currentChunk?.id) : null) ?? chunks[0]
  const unassignedTasks = todayTasks.filter((task) => task.chunkId === null)
  const showingAll = focusChunkId === allTasksView
  const showingUnassigned = !showingAll && (focusChunkId === unassignedChunk || (initialized && !focusChunk))
  const focusTasks = showingAll ? todayTasks : showingUnassigned ? unassignedTasks : todayTasks.filter((task) => task.chunkId === focusChunk?.id)
  const dayHabits = habitMonth === selectedMonth ? trackedHabits
    .filter((habit) => habit.add_to_day && !habit.archived_at && (habitOccurs(habit, selectedDate) || habitProgress(habit, selectedDate).amount > 0))
    .map((habit) => {
      const { amount, target } = habitProgress(habit, selectedDate, checkIns[habit.id])
      return { ...habit, chunkId: scheduledHabitChunk(habit, chunks), completed: amount >= target }
    })
    .sort((a, b) => (a.planned_time ?? '24:00').localeCompare(b.planned_time ?? '24:00')) : []
  const focusHabits = showingAll ? dayHabits : dayHabits.filter(({ chunkId }) => chunkId === (showingUnassigned ? null : focusChunk?.id))
  function selectChunk(chunkId) {
    const currentChunkId = showingAll ? allTasksView : showingUnassigned ? unassignedChunk : focusChunk?.id ?? null
    if (String(chunkId) !== String(currentChunkId)) playSound('page-turn')
    setFocusChunkId(chunkId)
  }
  const selectUnassigned = () => selectChunk(unassignedChunk)
  const completedCount = todayTasks.filter((task) => task.completedAt).length
  const overdue = overdueDate === today ? overdueTasks : empty
  const dismissedIds = dismissal?.date === today && Array.isArray(dismissal.ids) ? dismissal.ids : empty
  const showOverdue = overdue.some(({ id }) => !dismissedIds.includes(id))
  function unfinishedInChunk(chunkId, date) {
    return sameDayChunkTasks(todayTasks, { chunkId, chunkDate: date, today })
  }
  const previousTasks = unfinishedInChunk(previousChunk?.id, previousDate)
  const reviewTitle = { overdue: 'Overdue tasks', previous: 'Previous chunk', unscheduled: 'Unscheduled tasks' }

  function changeDate(amount) {
    const nextDate = shiftedDate(selectedDate, amount)
    setCelebration(null)
    setSproutReaction(null)
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      if (nextDate === today) next.delete('date')
      else next.set('date', nextDate)
      return next
    })
  }

  function dismissOverdue() {
    const value = { date: today, ids: overdue.map(({ id }) => id) }
    setDismissal(value)
    try {
      localStorage.setItem(dismissalKey, JSON.stringify(value))
    } catch {
      // Dismissal still works for this visit when storage is unavailable.
    }
  }

  function openDayReview(review) {
    dispatch(clearDayMutationError())
    if (review === 'overdue') {
      setSearchParams({ review: 'overdue' })
      return
    }
    setOtherReview({ kind: review, chunkId: previousChunk?.id, date: previousDate })
  }

  function closeDayReview() {
    if (showingOverdueReview) setSearchParams({}, { replace: true })
    setOtherReview(null)
    dispatch(clearDayMutationError())
  }

  async function applyReview(changes) {
    const result = await dispatch(reviewDayTasks(changes))
    if (reviewDayTasks.fulfilled.match(result)) offerTaskUndo(dispatch, result.payload.deletedIds, t)
    if (reviewDayTasks.fulfilled.match(result) && changes.some(({ markDone }) => markDone)) {
      playCheckSound()
      celebrateActivity(today, activity?.completed_today)
    }
    return reviewDayTasks.fulfilled.match(result)
  }

  async function togglePin(task) {
    const changes = task.pinned ? { pinned: false } : { pinned: true, plannedDate: today, chunkId: task.chunkId }
    const result = await dispatch(saveDayTask({ id: task.id, ...changes }))
    if (saveDayTask.fulfilled.match(result)) { setReviewTask(null); toast.success(t('Task moved.')) } else if (!result.meta.condition) toast.error(t(result.payload?.message || 'Could not move the task.'))
  }

  async function saveChunks(chunksToSave, name, colorDegree) {
    if (newRhythmDraft) {
      const chunks = chunksToSave.map((chunk) => ({
        name: chunk.name.trim(), start_time: chunk.startTime || null, end_time: chunk.endTime || null,
      }))
      setNewRhythmDraft({ ...newRhythmDraft, name, colorDegree, chunks: chunksToSave })
      dispatch(clearDayMutationError())
      if (selectedDate < today) setPastChoice({ name, chunks, color_degree: colorDegree }); else setRhythmSwitch({ name, chunks, color_degree: colorDegree })
      return
    }
    const result = await dispatch(saveDayChunks({ structureId: editingRhythm.id, chunks: chunksToSave }))
    if (saveDayChunks.fulfilled.match(result)) closeChunkEditor()
  }

  function closeChunkEditor() {
    if (isSaving) return
    setEditingRhythmId(null)
    clearModalDraft(rhythmDraftKey && rhythmDraftKey + ':fields')
    setNewRhythmDraft(null)
    dispatch(clearDayMutationError())
  }

  function closeAllRhythms() { if (isSaving) return; closeChunkEditor(); setSuggestingRhythm(false); setPastChoice(null); setShowRhythms(false) }
  function openRhythms(filter = 'all') {
    setRhythmFilter(typeof filter === 'string' ? filter : 'all')
    dispatch(clearDayMutationError())
    setRhythmTemplatesError(false)
    setShowRhythms(true)
  }

  function openTaskForm(task = null, initialChunkId = undefined) {
    dispatch(clearDayMutationError())
    setEditingTask(task)
    setTaskFormChunkId(selectedDate === today ? (initialChunkId === undefined ? (focusChunk?.id ?? null) : initialChunkId) : null)
    setShowAdd(!task)
  }

  function closeTaskForm() {
    if (isSaving) return
    clearModalDraft(taskDraftKey && taskDraftKey + ':fields')
    setShowAdd(false)
    setEditingTask(null)
    dispatch(clearDayMutationError())
  }

  async function toggleTask(task, moveToToday = false, origin) {
    const completedAt = task.completedAt ? null : new Date().toISOString()
    if (completedAt && task.plannedDate > today && !moveToToday) {
      setCompletionError(null)
      setFutureTaskPrompt(task)
      return
    }
    setCompletionError(null)
    if (!completedAt) setCelebration(null)
    const request = dispatch(setDayTaskCompletion({ id: task.id, completedAt, plannedDate: moveToToday ? today : undefined }))
    if (completedAt && store.getState().day.pendingCompletions[task.id]?.requestId === request.requestId) {
      celebrateTask(origin)
      shineTask(task.id)
      setSproutReaction({ date: moveToToday ? today : task.plannedDate, id: request.requestId, mood: 'happy' })
    }
    const result = await request
    if (setDayTaskCompletion.rejected.match(result) && !result.meta.condition) {
      setCompletionError(result.payload?.message ?? 'Could not update task completion. Try again.')
    }
    if (!setDayTaskCompletion.fulfilled.match(result) || !completedAt) return
    const date = result.payload.plannedDate
    celebrateActivity(date, activity?.completed_today)

    if (moveToToday) {
      setFutureTaskPrompt(null)
      const { chunkId, chunkName } = result.payload
      const name = chunks.find((chunk) => chunk.id === chunkId)?.name ?? chunkName
      toast.success(t(chunkId == null ? 'Completed today and kept unassigned.' : 'Completed today in {name}.', { name: name || t('the same chunk') }))
    }

    const day = store.getState().day
    if (day.loadedDate !== date) return

    const allDone = day.tasks.length > 0 && day.tasks.every((item) => item.completedAt && !day.pendingCompletions[item.id])
    if (allDone) {
      setSproutReaction({ date, id: result.meta.requestId, mood: 'party' })
      setCelebration({ date, id: result.meta.requestId })
      if (date === today) celebrateDay()
    }
  }

  async function toggleChecklist(task, checklistItem, completed, origin) {
    const request = dispatch(setTaskChecklistCompletion({
      taskId: task.id, itemId: checklistItem.id, completed,
      completedAt: completed ? new Date().toISOString() : null,
    }))
    if (completed && store.getState().day.pendingCompletions[task.id]?.steps?.[checklistItem.id]?.requestId === request.requestId) {
      celebrateTask(origin)
      if (task.checklistItems.every((item) => item.id === checklistItem.id || item.completedAt)) {
        shineTask(task.id)
        setSproutReaction({ date: task.plannedDate, id: request.requestId, mood: 'happy' })
      }
    }
    const result = await request
    if (!setTaskChecklistCompletion.fulfilled.match(result)) {
      if (!result.meta.condition) toast.error(t(result.payload?.message ?? 'Could not save this step. Try again.'))
      return
    }
    const updatedTask = result.payload
    if (completed && updatedTask.completedAt && !store.getState().day.pendingCompletions[task.id]) {
      celebrateActivity(updatedTask.plannedDate, activity?.completed_today)
      const currentDay = store.getState().day
      if (currentDay.loadedDate !== updatedTask.plannedDate) return
      const allDone = currentDay.tasks.length > 0 && currentDay.tasks.every((item) => item.completedAt && !currentDay.pendingCompletions[item.id])
      if (allDone) {
        setSproutReaction({ date: updatedTask.plannedDate, id: result.meta.requestId, mood: 'party' })
        setCelebration({ date: updatedTask.plannedDate, id: result.meta.requestId })
        if (updatedTask.plannedDate === today) celebrateDay()
      }
    }
  }

  function shineTask(id) {
    window.clearTimeout(shineTimer.current)
    setShiningTaskId(id)
    shineTimer.current = window.setTimeout(() => setShiningTaskId(null), 950)
  }

  function closeFutureTaskPrompt() {
    if (movingFutureTask) return
    setFutureTaskPrompt(null)
    setCompletionError(null)
  }

  function duplicateTask(task) {
    dispatch(saveDayTask({
      title: task.title,
      description: task.description,
      plannedDate: task.plannedDate,
      chunkId: task.chunkId,
      priority: task.priority,
      estimatedMinutes: task.estimatedMinutes,
      goalId: task.goalId,
    }))
  }

  async function quickAddTask(title) {
    const task = quickTaskInput(title, selectedDate, focusChunk?.id)
    if (!task || showingUnassigned || showingAll) return null
    const result = await dispatch(saveDayTask(task))
    if (saveDayTask.fulfilled.match(result)) {
      toast.success(t('Task saved.'))
      return result.payload
    }
    if (!result.meta.condition) toast.error(t(result.payload?.message || 'Could not save this task. Try again.'))
    return null
  }

  async function saveTask(task) {
    const result = await dispatch(saveDayTask(task))
    if (saveDayTask.fulfilled.match(result)) {
      clearModalDraft(taskDraftKey && taskDraftKey + ':fields')
      setShowAdd(false)
      setEditingTask(null)
    }
  }

  async function reorderTasks(ids, taskId) {
    const result = await dispatch(updateDayOrder({ ids, date: selectedDate, chunkId: showingUnassigned ? null : focusChunk?.id, taskId }))
    if (updateDayOrder.rejected.match(result) && !result.meta.condition) toast.error(t(result.payload?.message))
  }

  async function removeTask(task) {
    const result = await dispatch(deleteDayTask(task.id))
    if (deleteDayTask.fulfilled.match(result)) {
      setReviewTask(null)
      offerTaskUndo(dispatch, [task.id], t)
    }
  }

  async function removeTasks(selectedTasks) {
    return applyReview(selectedTasks.map(({ id }) => ({ id, delete: true })))
  }

  async function moveTasks(selected, changes) {
    const result = await dispatch(reviewDayTasks(selected.map((task) => ({ id: task.id, ...changes }))))
    if (reviewDayTasks.fulfilled.match(result)) { toast.success(t('Tasks moved.')); return true }
    toast.error(t(result.payload?.message || 'Could not move tasks.')); return false
  }
  async function moveTask(task, chunkId) {
    const result = await dispatch(saveDayTask({ id: task.id, chunkId }))
    if (saveDayTask.fulfilled.match(result)) { setReviewTask(null); toast.success(t('Task moved.')) } else if (!result.meta.condition) toast.error(t(result.payload?.message || 'Could not move the task.'))
  }

  async function applyTaskSuggestion(task, suggestion) {
    const changes = { id: task.id }
    if (Object.hasOwn(suggestion, 'chunk_id')) changes.chunkId = suggestion.chunk_id
    if (Object.hasOwn(suggestion, 'priority')) changes.priority = suggestion.priority
    if (Object.hasOwn(suggestion, 'estimated_minutes')) changes.estimatedMinutes = suggestion.estimated_minutes
    const result = await dispatch(saveDayTask(changes))
    if (saveDayTask.fulfilled.match(result)) { setReviewTask(null); toast.success(t('Task moved.')) } else if (!result.meta.condition) toast.error(t(result.payload?.message || 'Could not move the task.'))
  }

  function openReview(task) {
    dispatch(clearDayMutationError())
    setReviewTask(task)
  }

  function closeReview() {
    if (isSaving) return
    setReviewTask(null)
    dispatch(clearDayMutationError())
  }

  if (!initialized && tasksStatus !== 'failed') {
    return <div data-day-planner><SessionStatus embedded label={t("Loading Day")} /></div>
  }

  return (
    <div data-day-planner className="mx-auto max-w-[1070px] px-5 pb-12 pt-6 sm:px-8 sm:pt-8 lg:py-4">
      {mutationError && !showAdd && !editingTask && !reviewTask && !showRhythms && !dayReview && <p role="alert" className="mb-4 rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-4 text-sm text-[var(--theme-danger)]">{t(mutationError.message)}</p>}
      <fieldset disabled={isSaving} aria-busy={isSaving} className="m-0 min-w-0 border-0 p-0 disabled:opacity-75">
      {!isToday && (reviewOrigin === 'overdue' || reviewOrigin === 'all-overdue') && <Link
        to={reviewOrigin === 'all-overdue' ? `/day/overdue?date=${selectedDate}` : `/day?review=overdue&reviewDate=${selectedDate}`}
        className={`mb-4 inline-flex items-center gap-1 no-underline ${reviewButton}`}>{t("Back to overdue review")}</Link>}
      <div className={`flex flex-wrap items-center gap-3 ${navPosition === 'top' ? 'justify-end' : 'justify-between'}`}>
        {navPosition !== 'top' && <div className="flex min-w-0 basis-full flex-wrap items-center gap-x-3 gap-y-1 sm:flex-1 sm:basis-auto sm:gap-x-5 sm:gap-y-2">
          <div className="mono flex shrink-0 items-center gap-2 text-[10px] uppercase tracking-[.15em] rtl:normal-case rtl:tracking-normal text-muted"><span className="size-1.5 rounded-full bg-[var(--theme-accent)]" />{t("Day planner")}</div>
          <DayReminder />
        </div>}
        <DayDateNavigation date={selectedDate} onChange={changeDate} today={today} onToday={() => { setCelebration(null); setSproutReaction(null); setSearchParams((params) => { const next = new URLSearchParams(params); next.delete("date"); return next }) }} />
      </div>

      {isToday && needsRhythmSetup({ ready: initialized, rhythm: displayedRhythm, error: tasksStatus === 'failed' }) && <section className="day-rhythm-setup mt-5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-soft bg-[var(--theme-surface)] p-4 sm:p-5 lg:grid-cols-[auto_minmax(0,1fr)_auto]" aria-label={t('Set your rhythm')}>
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--theme-tint)] text-[var(--primary)]"><Icon name="clock" size={22} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-lg font-semibold">{t('Set your rhythm')}</h2>
          <p className="mb-0 mt-1 text-xs text-muted">{t('Choose a ready-made rhythm or create your own to organize your day.')}</p>
        </div>
        <DecoratedAction compact className="col-span-2 w-full lg:col-span-1 lg:w-auto" onClick={() => openRhythms()} icon={<Icon name="clock" size={15}/>}>{t('Choose a rhythm')}</DecoratedAction>
      </section>}

      <DayHero date={selectedDate} completedCount={completedCount} taskCount={todayTasks.length} loading={tasksLoading}
        plannerNote={navPosition === 'top'}
        unassignedCount={unassignedTasks.length} showingUnassigned={showingUnassigned} onSelectUnassigned={initialized ? selectUnassigned : undefined}
        mascot={isToday && focusChunk ? <DaySprout key={`${userId}:${today}`} userId={userId} date={today}
          reaction={sproutReaction?.date === today ? sproutReaction : null} /> : <SproutMascot />}
        settled={!todayTasks.some((task) => task.completionPending)}
        celebrationId={celebration?.date === selectedDate ? celebration.id : undefined}
        sign={isToday && showOverdue && <OverdueSign count={overdue.length} onReview={() => openDayReview('overdue')} onDismiss={dismissOverdue} />} />

      {tasksStatus === 'failed' && <div className="mt-4 flex items-center gap-2 text-sm" role="alert">
        <span>{t(error)}</span><button type="button" className={reviewButton} onClick={() => dispatch(fetchDay(selectedDate))}>{t("Retry")}</button>
      </div>}
      {isToday && <div className="mt-2 flex flex-wrap items-end gap-2">
        {!showOverdue && overdue.length > 0 && <button type="button" className="rounded-full border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-tint-strong)]" onClick={() => openDayReview('overdue')}>{t("Review overdue tasks")}</button>}
        {previousTasks.length > 0 && <button type="button" className={reviewButton} onClick={() => openDayReview('previous')}>{t('Previous chunk / {count} unfinished', { count: previousTasks.length })}</button>}
        {overdueDate === today && unscheduledTasks.length > 0 && <button type="button" className={reviewButton} onClick={() => openDayReview('unscheduled')}>{t('Unscheduled / {count}', { count: unscheduledTasks.length })}</button>}
      </div>}

      <section className="mt-5 lg:mt-3" aria-label={t("Day tasks")}>
        {activeDayStructure?.timingError && <p role="status" className="mb-3 text-xs text-muted">{activeDayStructure.timingError}</p>}
        {completionError && !futureTaskPrompt && <p role="alert" className="mb-3 text-sm text-[var(--theme-danger)]">{t(completionError)}</p>}
        {habitsError && <p role="alert" className="mb-3 text-xs text-muted">{t(habitsError.message)} <button type="button"
          onClick={() => dispatch(fetchHabits(selectedMonth))} className="underline">{t("Retry")}</button></p>}
        <div className={`grid items-stretch gap-4 ${chunksCollapsed ? 'lg:grid-cols-[minmax(0,1fr)_3.5rem]' : 'lg:grid-cols-[minmax(0,1fr)_290px]'}`}>
          <DayChunkRail collapsed={chunksCollapsed} navPosition={navPosition}>
            <DayChunkSelector key={activeDayStructure?.id ?? 'none'} rhythm={displayedRhythm} chunks={chunks} tasks={[...todayTasks, ...dayHabits]}
              focusChunkId={showingUnassigned || showingAll ? undefined : focusChunk?.id} currentChunkId={isToday ? currentChunk?.id : undefined} remainingMinutes={remainingMinutes}
              onSelect={selectChunk} onMoveTask={moveTask} onMoveTasks={(selected, chunkId) => moveTasks(selected, { chunkId, plannedDate: selectedDate })} loading={tasksLoading} initialized={initialized} onEdit={initialized ? openRhythms : undefined}
              collapsed={chunksCollapsed} onToggleCollapsed={() => setChunksCollapsed((value) => !value)}
              showingUnassigned={showingUnassigned} onSelectUnassigned={selectUnassigned}
              showingAll={showingAll} onSelectAll={() => selectChunk(allTasksView)} />
          </DayChunkRail>
          <div className="flex min-w-0 flex-col lg:col-start-1 lg:row-start-1">
          <FocusChunkPanel
            loading={tasksLoading}
            actionsDisabled={!initialized}
            key={`${selectedDate}-${showingAll ? allTasksView : showingUnassigned ? unassignedChunk : focusChunk?.id ?? 'none'}`}
            chunks={chunks} onMoveTasks={moveTasks}
            chunk={showingUnassigned || showingAll ? null : focusChunk}
            remainingMinutes={focusChunk?.id===currentChunk?.id&&!showingAll&&!showingUnassigned?remainingMinutes:null}
            onSetTimes={showCountdown&&isToday&&focusChunk&&(!focusChunk.startTime||!focusChunk.endTime)&&!showingAll&&!showingUnassigned?()=>setShowTimeRanges(true):undefined}
            unassigned={showingUnassigned}
            all={showingAll}
            tasks={focusTasks}
            habits={focusHabits}
            habitsCollapsed={habitsCollapsed}
            onToggleHabits={toggleHabits}
            date={selectedDate}
            habitToday={habitToday}
            onAddTask={() => openTaskForm(null, showingUnassigned || showingAll ? null : undefined)}
            onQuickAddTask={!showingUnassigned && !showingAll && focusChunk ? quickAddTask : undefined}
            onToggleTask={toggleTask}
            onToggleChecklist={toggleChecklist}
            shiningTaskId={shiningTaskId}
            onEditTask={openTaskForm}
            onReviewTask={openReview}
            reorderBusy={isSaving}
            onReorderTasks={showingAll ? undefined : reorderTasks}
            onReorderChecklist={(task, ids) => reorderTasks(ids, task.id)}
            onRemoveTask={removeTask}
            onRemoveTasks={removeTasks}
            onDuplicateTask={duplicateTask}
            onSuggestTask={() => setIdeaDestination({ chunk: showingUnassigned || showingAll ? null : focusChunk ?? null })}
          />
          </div>
        </div>
      </section>

      {(showAdd || editingTask) && <TaskDialog draftKey={taskDraftKey && taskDraftKey + ':fields'} key={editingTask?.id ?? 'new-task'} chunks={chunks} date={selectedDate} task={editingTask} initialChunkId={taskFormChunkId} onClose={closeTaskForm} onSave={saveTask} isSaving={isSaving} error={mutationError} />}
      {futureTaskPrompt && <Modal title={t("Move task to today?")} titleClassName="text-xl font-semibold" className="max-w-md"
        onClose={closeFutureTaskPrompt}>
        <p className="mt-3 text-sm text-muted">{t('Move “{title}” to today, keep its chunk, and mark it complete?', { title: futureTaskPrompt.title })}</p>
        {completionError && <p role="alert" className="mt-3 text-sm text-[var(--theme-danger)]">{t(completionError)}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className={reviewButton} disabled={movingFutureTask} onClick={closeFutureTaskPrompt}>{t("Cancel")}</button>
          <button type="button" disabled={movingFutureTask} onClick={() => toggleTask(futureTaskPrompt, true)}
            className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50">{movingFutureTask ? uiT("Moving…") : uiT("Move and complete")}</button>
        </div>
      </Modal>}
      {showTimeRanges&&<ChunkTimeRangeDialog rhythm={activeDayStructure} onClose={()=>setShowTimeRanges(false)}/>}
      <TaskReviewDialog key={reviewTask?.id ?? 'no-task-review'} task={reviewTask} chunks={chunks} onClose={closeReview} onMove={moveTask} onRemove={removeTask} onUnassign={(task) => moveTask(task, null)} onApplySuggestion={(suggestion) => applyTaskSuggestion(reviewTask, suggestion)} onTogglePin={togglePin} isSaving={isSaving} error={mutationError} />
      {editingRhythm && !rhythmSwitch && !pastChoice && <ChunkEditorDialog draftKey={rhythmDraftKey && rhythmDraftKey + ':fields'} key={editingRhythm.id ?? 'new-rhythm'} structure={editingRhythm} template={editingTemplate} onClose={closeChunkEditor} onCloseAll={closeAllRhythms} onSave={saveChunks} isSaving={isSaving} error={mutationError} />}
      {premiumRhythms && suggestingRhythm && <ChunkSuggestionDialog onCloseAll={closeAllRhythms} chunks={empty} onClose={() => setSuggestingRhythm(false)} onApply={(chosen) => {
        setNewRhythmDraft({ id: null, name: '', chunks: chosen })
        setSuggestingRhythm(false)
      }} />}
      {showRhythms && !editingRhythm && !(premiumRhythms && suggestingRhythm) && !rhythmSwitch && !pastChoice && <DayRhythmsDialog rhythms={dayStructures} templates={rhythmTemplates} templatesError={rhythmTemplatesError} onRetryTemplates={() => { setRhythmTemplatesError(false); setRhythmTemplatesRetry(value => value + 1) }} activeId={displayedRhythm?.id} currentRhythm={displayedRhythm} initialFilter={rhythmFilter} fullPagePath={selectedDate === today ? '/day/rhythms' : '/day/rhythms?date=' + selectedDate}
        saving={isSaving} error={mutationError}
        onDelete={async (id) => deleteDayRhythm.fulfilled.match(await dispatch(deleteDayRhythm(id)))}
        onClearError={() => dispatch(clearDayMutationError())}
        onSuggest={() => { dispatch(clearDayMutationError()); setSuggestingRhythm(true) }}
        onCreate={() => {
          setNewRhythmDraft({ id: null, name: '', chunks: [] })
          dispatch(clearDayMutationError())
        }}
        onChoose={(choice) => {
          dispatch(clearDayMutationError())
          if (selectedDate < today) { setPastChoice(choice.templateKey ? { template_key: choice.templateKey, use_local_times: Boolean(choice.useLocalTimes), include_duha: Boolean(choice.includeDuha) } : { id: choice.id }); return }
          setRhythmSwitch(choice.templateKey ? { template_key: choice.templateKey, ...(choice.useLocalTimes ? { use_local_times: true, include_duha: Boolean(choice.includeDuha) } : {}) } : { id: choice.id })
        }}
        onColor={(id, degree) => dispatch(saveRhythmColor({ id, degree }))}
        onRename={async (id, name) => saveRhythmColor.fulfilled.match(await dispatch(saveRhythmColor({ id, name })))}
        onEdit={(id) => { dispatch(clearDayMutationError()); setEditingRhythmId(id) }}
        onClose={() => { setShowRhythms(false); dispatch(clearDayMutationError()) }} />}
      {pastChoice && <Modal dismissOnBackdrop={false} dismissOnEscape={false} title={t("Change this past day's rhythm?")} mascot={null} className="max-w-md" onBack={() => setPastChoice(null)} onCloseAll={closeAllRhythms} onClose={() => { if (!pastSaving) setPastChoice(null) }}>
        <p className="mt-3 text-sm">{t("Only this date changes. Tasks with matching chunk names stay grouped; unmatched tasks move to Unassigned. Today's rhythm stays unchanged.")}</p>
        <div className="mt-4 flex justify-end gap-2"><button type="button" disabled={pastSaving} className="focus-room__secondary" onClick={() => setPastChoice(null)}>{t("Keep rhythm")}</button><button type="button" disabled={pastSaving} className="focus-room__primary" onClick={async () => {
          setPastSaving(true)
          try { await api.put(`/api/day-structures/dates/${selectedDate}`, pastChoice); dispatch(invalidateDay(selectedDate)); setPastSaving(false); await dispatch(fetchDay(selectedDate)).unwrap(); setPastChoice(null); setShowRhythms(false); setNewRhythmDraft(null); setEditingRhythmId(null) }
          catch (failure) { toast.error(t(failure.response?.data?.message || 'Could not change this day.')); setPastSaving(false) }
        }}>{t("Change this day")}</button></div>
      </Modal>}
      {rhythmSwitch && <RhythmSwitchDialog choice={rhythmSwitch} saving={isSaving} saveError={mutationError}
        onClose={() => { setRhythmSwitch(null); dispatch(clearDayMutationError()) }}
        onApply={async (plan) => {
          const result = await dispatch(chooseDayStructure(plan))
          if (chooseDayStructure.fulfilled.match(result)) {
            setRhythmSwitch(null)
            setShowRhythms(false)
            clearModalDraft(rhythmDraftKey && rhythmDraftKey + ':fields')
            setNewRhythmDraft(null)
          }
        }} />}
      </fieldset>
      {dayReview && <DayTaskReviewDialog
        key={showingOverdueReview ? `overdue-${reviewDate ?? 'dates'}` : dayReview.kind}
        title={t(reviewTitle[dayReview.kind])}
        tasks={{ overdue, previous: unfinishedInChunk(dayReview.chunkId, dayReview.date), unscheduled: unscheduledTasks }[dayReview.kind]}
        chunks={chunks}
        currentChunk={currentChunk}
        today={today}
        overdueReview={showingOverdueReview}
        initialDate={showingOverdueReview ? reviewDate : undefined}
        onClose={closeDayReview}
        onApply={applyReview}
        saving={isSaving}
        error={mutationError}
      />}
      {ideaDestination && <GoalTaskIdeasDialog date={selectedDate} chunk={ideaDestination.chunk} onClose={() => setIdeaDestination(null)} />}
      {isSaving && <p role="status" className="mt-3 text-xs text-muted">{t("Saving your changes…")}</p>}
    </div>
  )
}
