import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import api from '../../api'
import { fetchDay } from '../../store/slices/daySlice.js'
import { chunkLabel } from '../day/dayLabels'
import { fetchGoals } from '../../store/slices/goalsSlice.js'
import { fetchHabits } from '../../store/slices/habitsSlice.js'
import { syncFocusHistory } from '../focus/focusHistory'
import { useI18n } from '../locale/useI18n'
import { currentDashboardChunk, dashboardClock, dashboardGoals, dashboardTasks, todayHabits, dashboardReadStates } from './dashboardData'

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
  const [focusByKey, setFocusByKey] = useState({})
  const [period, setPeriod] = useState('week')
  const [chosenYear, setChosenYear] = useState(null)
  const [chosenMonth, setChosenMonth] = useState(null)
  const [firstYear, setFirstYear] = useState(null)
  const currentYear = Number(today.slice(0, 4))
  const currentMonth = Number(today.slice(5, 7))
  const year = Math.max(firstYear ?? currentYear, Math.min(chosenYear ?? currentYear, currentYear))
  const month = Math.min(chosenMonth ?? currentMonth, year === currentYear ? currentMonth : 12)
  const focusKey = [user.id, today, period, period === 'week' ? '' : year, period === 'month' ? month : ''].join(':')
  const [focusAttempt, setFocusAttempt] = useState(0)
  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [])
  // Goals and habits belong to the shared Redux store. Let accepted reads finish
  // even if this page unmounts (including React StrictMode's effect replay).
  const dayWriting = day.mutationStatus === 'loading'
  const habitsWriting = Boolean(habits.pending || Object.keys(habits.checkIns).length)
  useEffect(() => {
    if (dayWriting) return
    const request = dispatch(fetchDay(today))
    return () => request.abort()
  }, [dispatch, today, user.id, dayWriting])
  useEffect(() => { dispatch(fetchGoals()) }, [dispatch, user.id])
  useEffect(() => {
    if (!habitsWriting) dispatch(fetchHabits(today.slice(0, 7)))
  }, [dispatch, today, user.id, habitsWriting])
  useEffect(() => { syncFocusHistory(user.id).catch(() => {}) }, [user.id])
  useEffect(() => {
    const request = new AbortController()
    async function load() {
      try {
        const { data } = await api.get('/api/focus-history', { params: { period, year, month }, signal: request.signal, timeout: 10000 })
        if (!request.signal.aborted) {
          setFirstYear(data.first_year)
          setFocusByKey((previous) => Object.fromEntries([...Object.entries(previous).filter(([key]) => key !== focusKey).slice(-7), [focusKey, { data }]]))
        }
      } catch {
        if (!request.signal.aborted) setFocusByKey((previous) => ({ ...previous, [focusKey]: { ...previous[focusKey], error: true } }))
      }
    }
    load()
    return () => request.abort()
  }, [focusKey, focusAttempt, period, year, month])
  useEffect(() => {
    const refresh = (event) => {
      if (event.type === 'visibilitychange') {
        if (document.hidden) return
        syncFocusHistory(user.id).catch(() => {})
      } else if (event.detail?.userId !== user.id) return
      setFocusAttempt((attempt) => attempt + 1)
    }
    window.addEventListener('chunked:focus-history-synced', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.removeEventListener('chunked:focus-history-synced', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [user.id])
  const rawTasks = day.tasksByDate[today]?.tasks ?? (day.loadedDate === today ? day.tasks : empty)
  const tasks = dashboardTasks(rawTasks, today, day.pendingCompletions)
  const rhythm = day.activeDayStructure
  const chunks = (rhythm?.chunks ?? empty).map((chunk) => ({ ...chunk, displayName: chunkLabel(rhythm, chunk, t) }))
  const current = currentDashboardChunk(chunks, minute)
  const reads = dashboardReadStates(day, goals, habits, today)
  const scheduledHabits = reads.habitsReady ? todayHabits(habits.items, today, habits.checkIns) : empty
  return { user, today, now, hour, tasks, rhythm, chunks, ...current,
    overdueCount: day.overdueDate === today ? day.overdueTasks.length : 0,
    habits: scheduledHabits, goals: dashboardGoals(goals.items, tasks),
    ...reads,
    focus: focusByKey[focusKey] ?? null, focusAttempt,
    focusFilter: { period, year, month, firstYear: firstYear ?? currentYear, currentYear, currentMonth },
    setFocusPeriod: setPeriod, setFocusYear: setChosenYear, setFocusMonth: setChosenMonth,
    retryTasks: () => dispatch(fetchDay(today)), retryHabits: () => dispatch(fetchHabits(today.slice(0, 7))), retryGoals: () => dispatch(fetchGoals()), retryFocus: () => { setFocusByKey((previous) => { const next = { ...previous }; delete next[focusKey]; return next }); setFocusAttempt((attempt) => attempt + 1) },
    mutationBusy: day.mutationStatus === 'loading', mutationError: day.mutationError,
  }
}
