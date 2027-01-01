import api from '../../api'

// Translate Laravel's response once so the UI can keep using camelCase fields.
export function toDayStructure(structure) {
  if (!structure) return null
  return {
    id: structure.id,
    name: structure.name,
    type: structure.type,
    localTimes: structure.local_times,
    timingDate: structure.timing_date,
    timingTimezone: structure.timing_timezone,
    timingError: structure.timing_error,
    colorDegree: structure.color_degree,
    chunks: (structure.chunks ?? []).map((chunk) => ({
      id: chunk.id,
      name: chunk.name,
      startTime: chunk.start_time,
      endTime: chunk.end_time,
      sortOrder: chunk.sort_order,
    })).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
  }
}

export function toTask(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? '',
    plannedDate: task.planned_date?.slice(0, 10) ?? null,
    pinned: Boolean(task.pinned),
    chunkId: task.chunk_id,
    chunkName: task.chunk_name_snapshot,
    goalId: task.goal_id,
    goalTitle: task.goal?.title ?? null,
    priority: task.priority,
    estimatedMinutes: task.estimated_minutes ?? null,
    completedAt: task.completed_at,
    sortOrder: task.sort_order,
    checklistItems: (task.checklist_items ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      completedAt: item.completed_at,
      sortOrder: item.sort_order,
    })).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
  }
}

export function toTaskInput(task) {
  const fields = {
    title: 'title', description: 'description', plannedDate: 'planned_date',
    chunkId: 'chunk_id', priority: 'priority', completedAt: 'completed_at',
    goalId: 'goal_id', pinned: 'pinned', estimatedMinutes: 'estimated_minutes',
  }
  const mapped = Object.fromEntries(Object.entries(fields)
    .filter(([key]) => Object.hasOwn(task, key))
    .map(([key, field]) => [field, ['chunkId', 'goalId'].includes(key) ? (task[key] === '' || task[key] == null ? null : Number(task[key])) : task[key]]))
  if (Object.hasOwn(task, 'checklistItems')) {
    mapped.checklist_items = task.checklistItems.map((item) => ({
      ...(item.id == null ? {} : { id: item.id }),
      title: item.title.trim(),
      completed: Boolean(item.completedAt ?? item.completed),
    }))
  }
  return mapped
}

export function dayRequestError(error, fallback) {
  const status = error.response?.status
  if (status === 401) return { message: 'Your session has ended. Sign in again.', errors: {} }
  if (status === 419) return { message: 'Your session needs refreshing. Refresh the page and try again.', errors: {} }
  if (status === 403) return { message: 'Your account cannot access this planner. Check your email verification.', errors: {} }
  if (status === 409) return { message: error.response.data.message ?? 'Refresh your day and try again.', errors: {} }
  if (status === 404) return { message: 'This item is no longer available. Reload your day and try again.', errors: {} }
  if (status === 422) {
    const errors = error.response.data.errors ?? {}
    return { message: Object.values(errors).flat()[0] ?? error.response.data.message ?? 'Please check the details and try again.', errors }
  }
  return { message: fallback, errors: {} }
}

export async function loadDay(date, signal, includeStructure, isToday) {
  const rollover = isToday ? api.post('/api/tasks/carry-pinned', { today: date }, { signal }) : Promise.resolve()
  const tasksRequest = rollover.then(() => api.get('/api/tasks', {
    params: { planned_date: date, overdue_before: isToday ? date : undefined },
    signal,
  })).then(({ data }) => ({
    tasks: data.tasks.map(toTask),
    ...(isToday ? {
      overdueTasks: data.overdue_tasks.map(toTask),
      unscheduledTasks: data.unscheduled_tasks.map(toTask),
      overdueDate: date,
    } : {}),
  }))
  if (!includeStructure) {
    return tasksRequest
  }
  const [day, structuresResponse] = await Promise.all([
    tasksRequest,
    api.get('/api/day-structures', { signal, params: { date } }),
  ])
  return {
    activeDayStructure: toDayStructure(structuresResponse.data.current_day_structure ?? structuresResponse.data.active_day_structure),
    ...day,
    dayRhythm: toDayStructure(structuresResponse.data.day_rhythm ?? structuresResponse.data.active_day_structure),
    dayStructures: structuresResponse.data.day_structures.map(toDayStructure),
  }
}

export async function loadRhythmTemplates(signal) {
  const { data } = await api.get('/api/day-structures/templates', { signal })
  return Object.entries(data).map(([key, template]) => ({
    key,
    name: template.name,
    chunks: template.chunks.map((chunk) => ({ name: chunk.name, startTime: chunk.start_time ?? '', endTime: chunk.end_time ?? '' })),
  }))
}
