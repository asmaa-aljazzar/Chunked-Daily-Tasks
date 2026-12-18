import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { Link, useOutletContext, useParams } from 'react-router'
import Icon from '../../components/ui/Icon'
import Select from '../../components/ui/Select'
import SproutMascot from '../../components/user/SproutMascot'
import useCurrentChunk from '../../features/day/hooks/useCurrentChunk'
import { clearDayMutationError, fetchDay, saveDayTask, setDayTaskCompletion, setTaskChecklistCompletion } from '../../features/day/daySlice'
import TaskDialog from '../../features/day/components/TaskDialog'
import TaskStepCheckbox from '../../features/day/components/TaskStepCheckbox'
import useFocusTimer, { phases } from '../../features/focus/useFocusTimer'
import SharedFocusRoom, { StudyTogether } from '../../features/focus/SharedFocusRoom'
import FocusMedia from '../../features/focus/FocusMedia'
import FocusStage from '../../features/focus/FocusStage'
import TimerSettings from '../../features/focus/TimerSettings'
import '../../features/day/components/TaskListBody.css'
import './focusRoom.css'

const empty = []
const tasksPerPage = 6

function isTaskComplete(task, pending) {
  return Boolean(pending && !pending.steps ? pending.completedAt : task.completedAt)
}

function ChunkCountdown({ chunk, now }) {
  const [clock, setClock] = useState(Date.now)
  const [hours, minutes] = chunk.endTime.split(':').map(Number)
  const end = new Date(now)
  end.setHours(hours, minutes, 0, 0)
  if (end <= now) end.setDate(end.getDate() + 1)
  const remaining = Math.max(0, Math.ceil((end.getTime() - Math.max(clock, now.getTime())) / 1000))
  const time = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map((value) => String(value).padStart(2, '0')).join(':')

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  return <span className="focus-room__chunk-countdown" role="timer" aria-label={`Time left in ${chunk.name}`}>
    <span>Current chunk ends in</span>
    <span className="shrink-0 tabular-nums">{time}</span>
  </span>
}
export default function FocusRoom() {
  const { invite } = useParams()
  const user = useSelector((state) => state.auth.user)
  return <FocusMedia key={user.id} userId={user.id} premium={Boolean(user.is_premium)}>
    {(media) => invite ? <SharedFocusRoom key={invite} invite={invite} {...media} /> : <SoloFocusRoom {...media} />}
  </FocusMedia>
}

function SoloFocusRoom({ openMedia, backdrop, backdropActive, backdropColor, sound }) {
  const dispatch = useDispatch()
  const store = useStore()
  const { activity, celebrateActivity, celebrateTask, celebrateDay } = useOutletContext()
  const userId = useSelector((state) => state.auth.user?.id)
  const chunkPreferenceKey = `chunked:focus-chunk:${userId}`
  const chunks = useSelector((state) => state.day.activeDayStructure?.chunks ?? empty)
  const { currentChunk, today, now } = useCurrentChunk(chunks)
  const tasks = useSelector((state) => state.day.tasksByDate[today]?.tasks ?? empty)
  const loadError = useSelector((state) => state.day.error)
  const pendingCompletions = useSelector((state) => state.day.pendingCompletions)
  const mutationBusy = useSelector((state) => state.day.mutationStatus === 'loading')
  const mutationError = useSelector((state) => state.day.mutationError)
  const { settings, timer, seconds, running, toggle, selectMode, updateSettings } = useFocusTimer(userId)
  const [showSettings, setShowSettings] = useState(false)
  const [showStudy, setShowStudy] = useState(false)
  const [manualChunkId, setManualChunkId] = useState(() => {
    try {
      return localStorage.getItem(chunkPreferenceKey) ?? ''
    } catch {
      return ''
    }
  })
  const [taskError, setTaskError] = useState('')
  const draftKey = modalDraftKey(userId, 'focus-task')
  const [taskDraft, setTaskDraft] = useModalDraft(draftKey, 'taskDraft', null)
  function closeTaskDraft() {
    clearModalDraft(draftKey && draftKey + ':fields')
    setTaskDraft(null)
  }
  const [taskPage, setTaskPage] = useState(null)
  const [taskReaction, setTaskReaction] = useState(null)
  const [shiningTaskId, setShiningTaskId] = useState(null)
  const manualChunk = chunks.find((chunk) => String(chunk.id) === manualChunkId)
  const focusChunk = manualChunk ?? currentChunk
  const showingCurrentChunk = Boolean(currentChunk && focusChunk?.id === currentChunk.id)
  const chunkTasks = focusChunk ? tasks.filter((task) => task.chunkId === focusChunk.id) : []
  const completedCount = chunkTasks.filter((task) => isTaskComplete(task, pendingCompletions[task.id])).length
  const pageKey = `${today}:${focusChunk?.id}`
  const pageCount = Math.max(1, Math.ceil(chunkTasks.length / tasksPerPage))
  const page = taskPage?.key === pageKey ? Math.min(taskPage.number, pageCount) : 1
  const visibleTasks = chunkTasks.slice((page - 1) * tasksPerPage, page * tasksPerPage)
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  useEffect(() => {
    const request = dispatch(fetchDay(today))
    return () => request.abort()
  }, [dispatch, today])

  function chooseChunk(id) {
    setManualChunkId(id)
    setTaskError('')
    setTaskPage(null)
    try {
      if (id) localStorage.setItem(chunkPreferenceKey, id)
      else localStorage.removeItem(chunkPreferenceKey)
    } catch {
      // The selected chunk still applies for this visit.
    }
  }

  async function saveCompletion(task, checked, checkbox, step) {
    setTaskError('')
    if (!checked) setShiningTaskId((id) => id === task.id ? null : id)
    const completedAt = checked ? new Date().toISOString() : null
    const request = dispatch(step
      ? setTaskChecklistCompletion({ taskId: task.id, itemId: step.id, completed: checked, completedAt })
      : setDayTaskCompletion({ id: task.id, completedAt }))
    const pending = store.getState().day.pendingCompletions[task.id]
    const save = step ? pending?.steps?.[step.id] : pending
    if (checked && save?.requestId === request.requestId) {
      celebrateTask(checkbox.getBoundingClientRect())
      if (!step || task.checklistItems.every((item) => item.id === step.id || item.completedAt)) {
        setShiningTaskId(task.id)
        setTaskReaction({ id: request.requestId, date: today, mood: 'happy' })
      }
    }

    const result = await request
    if (result.meta.requestStatus === 'rejected') {
      if (!result.meta.condition) setTaskError(result.payload?.message ?? 'Couldn’t update the task. Try again.')
      return
    }
    if (!checked || !result.payload.completedAt) return

    const day = store.getState().day
    if (day.pendingCompletions[task.id]) return
    const date = result.payload.plannedDate
    const dayTasks = day.tasksByDate[date]?.tasks ?? (day.loadedDate === date ? day.tasks : empty)
    const allDone = dayTasks.length > 0 && dayTasks.every((item) => item.completedAt && !day.pendingCompletions[item.id])
    celebrateActivity(date, activity?.completed_today)
    if (allDone && date === today) {
      setTaskReaction({ id: result.meta.requestId, date, mood: 'party' })
      celebrateDay()
    }
  }

  async function addTask(task) {
    const result = await dispatch(saveDayTask(task))
    if (saveDayTask.fulfilled.match(result)) closeTaskDraft()
  }

  return <>
    <FocusStage title="Focus Room" backdrop={backdrop} backdropActive={backdropActive} backdropColor={backdropColor} sound={sound} panelLabel="Current chunk" time={time}
      headerDetail={currentChunk && <ChunkCountdown chunk={currentChunk} now={now} />}
      panelSubtitle={focusChunk && <span className="flex justify-center gap-1.5">
        <span className={`truncate ${showingCurrentChunk ? 'rounded-md bg-[var(--theme-tint)] px-1.5 text-[var(--theme-ink)]' : ''}`}>{focusChunk.name}</span>
        <span className="shrink-0 tabular-nums" aria-label={`${completedCount} of ${chunkTasks.length} tasks complete`}>{completedCount}/{chunkTasks.length}</span>
      </span>}
      panelSubtitleTitle={focusChunk?.name}
      timerAction={{ label: running ? 'Pause' : timer.remaining < timer.duration ? 'Resume' : 'Start', onClick: toggle }}
      settings={[
        { label: 'Timer settings', icon: 'clock', onSelect: () => setShowSettings(true) },
        { label: 'Background & sound', icon: 'image', onSelect: openMedia },
      ]}
      actions={<button type="button" className="focus-room__secondary" onClick={() => setShowStudy(true)}>Study together</button>}
      timer={<section className="focus-room__timer" aria-label="Focus timer">
        <SproutMascot className="focus-room__sprout" reactionId={taskReaction?.id}
          mood={taskReaction?.date === today ? taskReaction.mood : running && timer.mode !== 'focus' ? 'sleep' : 'idle'} />
        <div className="focus-room__phases" aria-label="Timer phase">
          {Object.entries(phases).map(([mode, label]) => <button type="button" key={mode} disabled={running}
            aria-pressed={timer.mode === mode} onClick={() => { if (timer.mode !== mode) selectMode(mode) }}>{label}</button>)}
        </div>
        <div className="focus-room__time" role="timer" aria-label={phases[timer.mode]}>{time}</div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="focus-room__primary" onClick={toggle}>{running ? 'Pause' : 'Start'}</button>
          <button type="button" className="focus-room__secondary" onClick={() => selectMode(timer.mode)}>Reset</button>
        </div>
        <div className="focus-room__goal">
          <progress max={settings.goal} value={Math.min(timer.completed, settings.goal)} aria-label="Focus sessions completed" />
          <span role="status">{timer.completed} / {settings.goal} sessions</span>
        </div>
      </section>}
      panel={<>
        <div className="focus-room__task-header grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <Select aria-label="Choose a chunk" title={focusChunk?.name} disabled={!chunks.length} value={manualChunk?.id ?? ''}
            className={showingCurrentChunk ? 'focus-room__current-select' : undefined}
            onChange={(event) => chooseChunk(event.target.value)}>
            <option value="">{manualChunk ? 'Follow time' : currentChunk?.name ?? 'Choose a chunk'}</option>
            <optgroup label="Keep a chunk selected">
              {chunks.map((chunk) => <option key={chunk.id} value={chunk.id}>{chunk.name}</option>)}
            </optgroup>
          </Select>
          <Link className="whitespace-nowrap" to="/day"><Icon name="compass" size={16} /> Open Day</Link>
        </div>
        {taskError && <p role="alert" className="text-[var(--theme-danger)]">{taskError}</p>}
        {loadError ? <p>Couldn’t load your tasks.</p>
          : visibleTasks.length > 0 ? <ul className="focus-room__tasks">{visibleTasks.map((task) => {
            const pending = pendingCompletions[task.id]
            const completed = isTaskComplete(task, pending)
            const checklist = task.checklistItems ?? empty
            const blocked = !completed && checklist.some((item) => !item.completedAt)
            return <li key={task.id} className={`grid gap-1 rounded-lg px-2 py-1.5 ${shiningTaskId === task.id ? 'task-shine-once' : ''}`}
              onAnimationEnd={(event) => {
                if (event.target === event.currentTarget) setShiningTaskId((id) => id === task.id ? null : id)
              }}>
              <label className="flex items-start gap-2">
                <TaskStepCheckbox checked={completed} disabled={mutationBusy || Boolean(pending) || blocked}
                  onChange={(event) => saveCompletion(task, event.target.checked, event.currentTarget)} />
                <span className={completed ? 'text-muted line-through' : undefined}>{task.title}</span>
              </label>
              {checklist.map((item) => <label key={item.id} className="flex items-start gap-2 ps-7 text-xs">
                <TaskStepCheckbox checked={Boolean(pending?.steps?.[item.id] ? pending.steps[item.id].completedAt : item.completedAt)}
                  disabled={mutationBusy || Boolean(pending)}
                  onChange={(event) => saveCompletion(task, event.target.checked, event.currentTarget, item)} />
                <span>{item.title}</span>
              </label>)}
            </li>
          })}</ul>
            : focusChunk ? <p>No tasks in this chunk.</p>
              : chunks.length === 0 && <p>No chunks available. Open Day to set up a rhythm.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="focus-room__secondary inline-flex items-center gap-1.5"
          disabled={mutationBusy} onClick={() => {
            dispatch(clearDayMutationError())
            setTaskDraft({ date: today, chunkId: focusChunk?.id })
          }}>
          <Icon name="plus" size={16} /> Add task
        </button>
        {!loadError && pageCount > 1 && <nav aria-label="Task pages" className="flex items-center gap-1">
          <button type="button" aria-label="Previous task page" disabled={page === 1}
            className="focus-room__secondary focus-room__task-page-arrow"
            onClick={() => setTaskPage({ key: pageKey, number: page - 1 })}><Icon name="left" size={15} /></button>
          <span aria-live="polite" className="whitespace-nowrap text-xs tabular-nums">{page} / {pageCount}</span>
          <button type="button" aria-label="Next task page" disabled={page === pageCount}
            className="focus-room__secondary focus-room__task-page-arrow"
            onClick={() => setTaskPage({ key: pageKey, number: page + 1 })}><Icon name="right" size={15} /></button>
        </nav>}
        </div>
      </>} />
    {taskDraft && <TaskDialog draftKey={draftKey && draftKey + ':fields'} chunks={chunks} date={taskDraft.date} initialChunkId={taskDraft.chunkId}
      isSaving={mutationBusy} error={mutationError} onSave={addTask}
      onClose={() => { if (!mutationBusy) closeTaskDraft() }} />}
    {showSettings && <TimerSettings settings={settings} onClose={() => setShowSettings(false)}
      onSave={(next) => { updateSettings(next); setShowSettings(false) }} />}
    {showStudy && <StudyTogether settings={settings} onClose={() => setShowStudy(false)} />}
  </>
}
