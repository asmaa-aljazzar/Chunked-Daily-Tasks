import { chunkAtTime } from '../day/chunkTimes.js'
import { habitOccurs, habitProgress, weekStart } from '../habits/habitTracking.js'

// An empty successful response is data, not a loading state. Do not show
// an error or completions from a different day/week while its replacement loads.
export function dashboardReadStates(day, goals, habits, today) {
  const month = today.slice(0, 7)
  const dayReady = Boolean(day.tasksByDate[today])
  const tasksError = !dayReady && day.loadedDate === today && day.tasksStatus === 'failed' ? day.error : null
  const habitsReady = habits.week ? habits.week === weekStart(today) : habits.month === month
  const habitsError = !habitsReady && habits.requestedRange === month ? habits.error : null
  const goalsReady = goals.fetchedAt != null || goals.items.length > 0
  return {
    loadingTasks: !dayReady && !tasksError,
    loadingRhythm: !day.initialized && !tasksError,
    tasksError,
    habitsReady,
    loadingHabits: !habitsReady && !habitsError,
    habitsError,
    loadingGoals: !goalsReady && goals.status !== 'error',
    goalsError: !goalsReady && goals.status === 'error' ? goals.error : null,
  }
}

export function dashboardClock(now, timezone = 'Asia/Amman') {
  let formatter
  try { formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }
  catch { formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }
  const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]))
  return { today: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute), hour: Number(parts.hour) }
}

export function dashboardTasks(tasks, today, pending = {}) {
  return tasks.filter((task) => task.plannedDate === today).map((task) => {
    const saving = pending[task.id]
    const steps = saving?.steps ? (task.checklistItems ?? []).map((item) => saving.steps[item.id] ? { ...item, completedAt: saving.steps[item.id].completedAt } : item) : task.checklistItems ?? []
    let completedAt = saving && Object.hasOwn(saving, 'completedAt') ? saving.completedAt : task.completedAt
    if (saving?.steps) completedAt = steps.length && steps.every((step) => step.completedAt) ? completedAt : null
    return { ...task, checklistItems: steps, completedAt, completionPending: Boolean(saving) }
  })
}

export function nextTasks(tasks, chunkId = null) {
  const priority = { high: 0, medium: 1, low: 2 }
  return tasks.filter((task) => !task.completedAt && (chunkId == null || task.chunkId === chunkId))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (priority[a.priority] ?? 1) - (priority[b.priority] ?? 1) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id)
}

export function currentDashboardChunk(chunks, minute) {
  const current = chunkAtTime(chunks, minute).currentChunk
  if (current) return { chunk: current, upcoming: false }
  const upcoming = chunks.filter((chunk) => chunk.startTime).map((chunk) => {
    const [hours, minutes] = chunk.startTime.split(':').map(Number)
    return { chunk, start: hours * 60 + minutes }
  }).filter(({ start }) => start > minute).sort((a, b) => a.start - b.start)[0]
  return { chunk: upcoming?.chunk ?? null, upcoming: Boolean(upcoming) }
}

export function todayHabits(habits, today, pending = {}) {
  return habits.filter((habit) => !habit.archived_at && (habitOccurs(habit, today) || habitProgress(habit, today, pending[habit.id]).amount > 0))
    .sort((a, b) => Number(habitProgress(a, today, pending[a.id]).amount >= habitProgress(a, today, pending[a.id]).target) - Number(habitProgress(b, today, pending[b.id]).amount >= habitProgress(b, today, pending[b.id]).target) || (a.planned_time ?? '24:00').localeCompare(b.planned_time ?? '24:00') || a.id - b.id)
}

export function goalProgress(goal) {
  const tasks = goal.tasks ?? []
  const completed = tasks.filter((task) => task.completedAt ?? task.completed_at).length
  return { total: tasks.length, completed, percent: tasks.length ? Math.round(completed / tasks.length * 100) : null }
}

export function dashboardGoals(goals, tasks) {
  const relevant = new Set(tasks.filter((task) => !task.completedAt).map((task) => task.goalId))
  return goals.filter((goal) => !goal.is_archive && !goal.completed_at)
    .sort((a, b) => Number(relevant.has(b.id)) - Number(relevant.has(a.id)) || String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')) || b.id - a.id)
}

export function focusYears(firstYear, currentYear) {
  const start = Number.isInteger(firstYear) && firstYear >= 1900 ? Math.min(firstYear, currentYear) : currentYear
  return Array.from({ length: currentYear - start + 1 }, (_, i) => currentYear - i)
}

export function focusDuration(seconds, language = 'en') {
  const locale = language === 'ar' ? 'ar-JO' : 'en'
  const duration = Math.max(0, Number(seconds) || 0)
  const minutes = Math.floor(duration / 60)
  const format = (value, unit) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(value)
  if (duration > 0 && duration < 60) return format(Math.floor(duration), 'second')
  if (minutes < 60) return format(minutes, 'minute')
  return [format(Math.floor(minutes / 60), 'hour'), minutes % 60 ? format(minutes % 60, 'minute') : null].filter(Boolean).join(' ')
}

export function focusDateLabel(date, locale, options) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'))
}

export function focusAxis(values, period = 'week') {
  const highest = Math.max(period === 'year' ? 4 * 3600 : 20 * 60, ...values.map((value) => Math.max(0, Number(value) || 0)))
  const required = highest / 4
  const choices = [1, 2, 5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 1800, 3600, 7200, 14400, 28800].map((minutes) => minutes * 60)
  const step = choices.find((seconds) => seconds >= required) ?? Math.ceil(required / 3600) * 3600
  return { maximum: step * 4, ticks: Array.from({ length: 5 }, (_, index) => index * step) }
}
