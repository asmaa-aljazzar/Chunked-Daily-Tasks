import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import api from '../../api'
import { fetchDay } from '../day/daySlice'
import { chunkLabel } from '../day/dayLabels'
import { fetchGoals } from '../goals/goalsSlice'
import { fetchHabits } from '../habits/habitsSlice'
import { syncFocusHistory } from '../focus/focusHistory'
import { useI18n } from '../locale/useI18n'
import { currentDashboardChunk, dashboardClock, dashboardGoals, dashboardTasks, todayHabits } from './dashboardData'

const empty = []
export default function useDashboardData() {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const day = useSelector((state) => state.day)
  const goals = useSelector((state) => state.goals)
  const habits = useSelector((state) => state.habits)
  const [now, setNow] = useState(() => new Date())
  const { today, minute, hour } = dashboardClock(now, user?.timezone)
  const [focus, setFocus] = useState(null)
  const [focusAttempt, setFocusAttempt] = useState(0)
  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [])
  useEffect(() => {
    const requests = [dispatch(fetchDay(today)), dispatch(fetchGoals()), dispatch(fetchHabits(today.slice(0, 7)))]
    return () => requests.forEach((request) => request.abort())
  }, [dispatch, today, user?.id])
  useEffect(() => {
    const request = new AbortController()
    async function load() {
      await syncFocusHistory(user.id).catch(() => {})
      if (request.signal.aborted) return
      try {
        const { data } = await api.get('/api/focus-history', { params: { daily: 1 }, signal: request.signal, timeout: 10000 })
        if (!request.signal.aborted) setFocus({ date: today, data })
      } catch { if (!request.signal.aborted) setFocus({ date: today, error: true }) }
    }
    load()
    return () => request.abort()
  }, [user.id, today, focusAttempt])
  useEffect(() => {
    const refresh = (event) => { if (event.type === 'visibilitychange' ? !document.hidden : event.detail?.userId === user.id) setFocusAttempt((attempt) => attempt + 1) }
    window.addEventListener('chunked:focus-history-synced', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.removeEventListener('chunked:focus-history-synced', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [user.id])
  const rawTasks = day.tasksByDate[today]?.tasks ?? (day.loadedDate === today ? day.tasks : empty)
  const tasks = dashboardTasks(rawTasks, today, day.pendingCompletions)
  const rhythm = day.activeDayStructure
  const chunks = (rhythm?.chunks ?? empty).map((chunk) => ({ ...chunk, displayName: chunkLabel(rhythm, chunk, t) }))
  const current = currentDashboardChunk(chunks, minute)
  const scheduledHabits = habits.month === today.slice(0, 7) ? todayHabits(habits.items, today, habits.checkIns) : empty
  return { user, today, now, hour, tasks, rhythm, chunks, ...current,
    overdueCount: day.overdueDate === today ? day.overdueTasks.length : 0,
    habits: scheduledHabits, goals: dashboardGoals(goals.items, tasks),
    loadingTasks: !day.tasksByDate[today] && day.tasksStatus !== 'failed',
    tasksError: day.tasksStatus === 'failed' ? day.error : null,
    loadingHabits: habits.month !== today.slice(0, 7) && !habits.error,
    habitsError: habits.error, loadingGoals: (goals.status === 'loading' || goals.status === 'idle') && !goals.items.length, goalsError: goals.error,
    focus: focus?.date === today ? focus : null, focusAttempt,
    retryTasks: () => dispatch(fetchDay(today)), retryHabits: () => dispatch(fetchHabits(today.slice(0, 7))), retryGoals: () => dispatch(fetchGoals()), retryFocus: () => { setFocus(null); setFocusAttempt((attempt) => attempt + 1) },
    mutationBusy: day.mutationStatus === 'loading', mutationError: day.mutationError,
  }
}
