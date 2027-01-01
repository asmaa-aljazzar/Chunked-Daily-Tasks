import { createAction, createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import api from '../../api'
import { clearSessionUser, setSessionUser } from './authSlice.js'
import { dayRequestError, loadDay, toDayStructure, toTask, toTaskInput } from '../../features/day/dayApi'
import { localDateKey } from '../../features/day/dayData'

export const fetchDay = createAsyncThunk('day/fetchDay', async (date, { signal, rejectWithValue, getState, fulfillWithValue }) => {
  try {
    const state = getState().day
    const datedRhythm = state.dayStructures.some((rhythm) => rhythm.localTimes)
    return fulfillWithValue(await loadDay(date, signal, !state.initialized || datedRhythm || !state.rhythmsByDate[date], date === localDateKey(new Date(),getState().auth.user?.timezone||"Asia/Amman")), { receivedAt: Date.now() })
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not load your day. Try again.'))
  }
}, { condition: (date, { getState }) => {
  const state = getState().day
  const cached = state.tasksByDate[date]
  const needsRollover = date === localDateKey(new Date(),getState().auth.user?.timezone||"Asia/Amman") && state.overdueDate !== date
  const needsTimes = state.activeDayStructure?.localTimes && (state.activeDayStructure.timingDate !== date || state.activeDayStructure.timingError)
  return state.mutationStatus !== 'loading' && (needsTimes || needsRollover || !state.initialized || !cached || Date.now() - cached.fetchedAt >= 55000)
} })

export const saveDayChunks = createAsyncThunk('day/saveChunks', async ({ structureId, chunks }, { signal, rejectWithValue }) => {
  try {
    const { data } = await api.patch(`/api/day-structures/${structureId}/chunks`, {
      chunks: chunks.map((chunk) => ({ id: chunk.id ?? null, name: chunk.name.trim(), start_time: chunk.startTime || null, end_time: chunk.endTime || null })),
    }, { signal })
    return { structure: toDayStructure(data.day_structure), removedIds: data.removed_chunk_ids }
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not save your chunks. Try again.'))
  }
}, { condition: (_, { getState }) => getState().day.mutationStatus !== 'loading' })

export const saveRhythmColor = createAsyncThunk('day/saveRhythmColor', async ({ id, degree, name }, { signal, rejectWithValue }) => {
  try {
    const { data } = await api.patch(`/api/day-structures/${id}`, { ...(degree !== undefined ? { color_degree: degree } : {}), ...(name !== undefined ? { name: name.trim() } : {}) }, { signal })
    return toDayStructure(data)
  } catch (error) {
    return rejectWithValue(dayRequestError(error, name !== undefined ? 'Could not rename this rhythm.' : 'Could not save the rhythm color.'))
  }
}, { condition: (_, { getState }) => getState().day.mutationStatus !== 'loading' })

// Task completion has its own per-task pending state, separate from form saves.
export const setDayTaskCompletion = createAsyncThunk('day/setTaskCompletion', async ({ id, completedAt, plannedDate }, { signal, rejectWithValue }) => {
  try {
    const changes = { completed_at: completedAt, ...(plannedDate ? { planned_date: plannedDate } : {}) }
    const { data } = await api.patch(`/api/tasks/${id}`, changes, { signal })
    return toTask(data)
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not update task completion. Try again.'))
  }
}, { condition: ({ id }, { getState }) => {
  const state = getState().day
  return state.mutationStatus !== 'loading' && !state.pendingCompletions[id]
} })

const checklistSaves = new Map()

export const setTaskChecklistCompletion = createAsyncThunk('day/setTaskChecklistCompletion', async ({ taskId, itemId, completed }, { signal, rejectWithValue, getState }) => {
  const userId = getState().auth.user?.id
  const key = `${userId}:${taskId}`
  const previous = checklistSaves.get(key)
  const save = (async () => {
    await previous?.catch(() => {})
    signal.throwIfAborted()
    if (getState().auth.user?.id !== userId) throw new Error('The signed-in account changed.')
    const { data } = await api.patch(`/api/tasks/${taskId}/checklist/${itemId}`, { completed }, { signal })
    return toTask(data)
  })()
  checklistSaves.set(key, save)
  try {
    return await save
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not update this step. Try again.'))
  } finally {
    if (checklistSaves.get(key) === save) checklistSaves.delete(key)
  }
}, { condition: ({ taskId, itemId }, { getState }) => {
  const state = getState().day
  const pending = state.pendingCompletions[taskId]
  return state.mutationStatus !== 'loading' && (!pending || (pending.steps && !pending.steps[itemId]))
} })

export const saveDayTask = createAsyncThunk('day/saveTask', async (task, { signal, rejectWithValue }) => {
  try {
    const data = toTaskInput(task)
    const response = task.id == null
      ? await api.post('/api/tasks', data, { signal })
      : await api.patch(`/api/tasks/${task.id}`, data, { signal })
    return toTask(response.data)
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not save this task. Try again.'))
  }
}, { condition: (task, { getState }) => getState().day.mutationStatus !== 'loading' && !getState().day.pendingCompletions[task.id] })

export const deleteDayTask = createAsyncThunk('day/deleteTask', async (id, { signal, rejectWithValue }) => {
  try {
    await api.delete(`/api/tasks/${id}`, { signal })
    return id
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not delete this task. Try again.'))
  }
}, { condition: (id, { getState }) => getState().day.mutationStatus !== 'loading' && !getState().day.pendingCompletions[id] })

export const updateDayOrder = createAsyncThunk('day/updateOrder', async ({ ids, date, chunkId, taskId, restore }, { signal, rejectWithValue }) => {
  try {
    const url = restore ? '/api/tasks/restore' : taskId ? `/api/tasks/${taskId}/checklist/reorder` : '/api/tasks/reorder'
    const { data } = await api.patch(url, { ids, date, chunk_id: chunkId }, { signal })
    return data.tasks.map(toTask)
  } catch (error) {
    return rejectWithValue(dayRequestError(error, restore ? 'Could not restore those tasks.' : 'Could not save the order.'))
  }
}, { condition: ({ ids, taskId }, { getState }) => {
  const { mutationStatus, pendingCompletions } = getState().day
  return mutationStatus !== 'loading' && !(taskId ? pendingCompletions[taskId] : ids.some((id) => pendingCompletions[id]))
} })

export const deleteDayRhythm = createAsyncThunk('day/deleteRhythm', async (id, { signal, rejectWithValue }) => {
  try {
    await api.delete(`/api/day-structures/${id}`, { signal })
    return id
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not delete this rhythm. Try again.'))
  }
}, { condition: (_, { getState }) => getState().day.mutationStatus !== 'loading' })

export const reviewDayTasks = createAsyncThunk('day/reviewTasks', async (tasks, { signal, rejectWithValue }) => {
  try {
    const { data } = await api.patch('/api/tasks/review', {
      tasks: tasks.map(({ id, delete: remove, markDone, ...task }) => ({
        id, ...(remove ? { delete: true } : markDone ? { mark_done: true } : toTaskInput(task)),
      })),
    }, { signal })
    return { tasks: data.tasks.map(toTask), deletedIds: data.deleted_ids }
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not update these tasks. Try again.'))
  }
}, { condition: (tasks, { getState }) => {
  const state = getState().day
  return state.mutationStatus !== 'loading' && !tasks.some(({ id }) => state.pendingCompletions[id])
} })

export const chooseDayStructure = createAsyncThunk('day/chooseStructure', async (plan, { signal, rejectWithValue }) => {
  try {
    const { data } = await api.post('/api/day-structures/switch', plan, { signal })
    return { rhythm: toDayStructure(data.rhythm), tasks: data.tasks.map(toTask) }
  } catch (error) {
    return rejectWithValue({ ...dayRequestError(error, 'Could not switch your day rhythm. Try again.'), status: error.response?.status })
  }
}, { condition: (_, { getState }) => getState().day.mutationStatus !== 'loading' })

const initialState = {
  initialized: false,
  tasksStatus: 'idle',
  tasksByDate: {},
  activeDayStructure: null,
  dayStructures: [],
  tasks: [],
  overdueDate: null,
  overdueTasks: [],
  unscheduledTasks: [],
  rhythmsByDate: {},
  loadedDate: null,
  status: 'idle',
  error: null,
  requestId: null,
  mutationStatus: 'idle',
  mutationError: null,
  mutationRequestId: null,
  pendingCompletions: {},
  completionsDuringRead: {},
}
export const syncGoalDeletedTasks = createAction('day/syncGoalDeletedTasks')
export const timeRangesSaved = createAction('day/timeRangesSaved')
export const localTimePreferencesChanged = createAction('day/localTimePreferencesChanged')

function syncChangedTasks(state, tasks, deletedIds = [], invalidateRead = true) {
  const changedIds = new Set([...deletedIds, ...tasks.map((task) => task.id)])
  function sync(items, additions) {
    return [...items.filter((task) => !changedIds.has(task.id)), ...additions]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
  }
  state.tasks = sync(state.tasks, tasks.filter((task) => task.plannedDate && task.plannedDate === state.loadedDate))
  state.overdueTasks = sync(state.overdueTasks, tasks.filter((task) => (
    state.overdueDate && task.plannedDate && task.plannedDate < state.overdueDate && !task.completedAt && !task.pinned
  )))
  state.unscheduledTasks = sync(state.unscheduledTasks, tasks.filter((task) => !task.plannedDate && !task.completedAt))
  for (const [date, cached] of Object.entries(state.tasksByDate)) {
    cached.tasks = sync(cached.tasks, tasks.filter((task) => task.plannedDate === date))
  }
  // A read started before this write can still return the previous task state.
  if (invalidateRead) {
    state.requestId = null
    state.tasksStatus = 'succeeded'
  }
}

const daySlice = createSlice({
  name: 'day',
  initialState,
  reducers: {
    invalidateDay(state, action) { if (state.tasksByDate[action.payload]) state.tasksByDate[action.payload].fetchedAt = 0; delete state.rhythmsByDate[action.payload] },
    selectCachedDay(state, action) {
      state.requestId = null
      state.loadedDate = action.payload
      state.tasks = state.tasksByDate[action.payload]?.tasks ?? []
      state.tasksStatus = state.tasksByDate[action.payload] ? 'succeeded' : 'loading'
      state.error = null
    },
    clearDayMutationError(state) {
      state.mutationError = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(clearSessionUser, () => initialState)
      .addCase(setSessionUser, () => initialState)
      .addCase(fetchDay.pending, (state, action) => {
        state.status = state.initialized ? 'succeeded' : 'loading'
        state.tasksStatus = state.tasksByDate[action.meta.arg] ? 'succeeded' : 'loading'
        state.error = null
        state.requestId = action.meta.requestId
        state.completionsDuringRead = {}
        state.loadedDate = action.meta.arg
        state.tasks = state.tasksByDate[action.meta.arg]?.tasks ?? []
      })
      .addCase(fetchDay.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        Object.assign(state, action.payload)
        if (Object.hasOwn(action.payload, "dayRhythm")) state.rhythmsByDate[action.meta.arg] = action.payload.dayRhythm
        state.initialized = true
        state.tasksStatus = 'succeeded'
        state.tasksByDate[action.meta.arg] = { tasks: action.payload.tasks, fetchedAt: action.meta.receivedAt }
        if (action.payload.overdueDate) {
          const todayIds = new Set(action.payload.tasks.map((task) => task.id))
          for (const [date, cached] of Object.entries(state.tasksByDate)) {
            if (date !== action.meta.arg) cached.tasks = cached.tasks.filter((task) => !todayIds.has(task.id))
          }
        }
        // Keep a bounded set of recently visited dates in memory.
        const dates = Object.keys(state.tasksByDate).sort((a, b) => state.tasksByDate[a].fetchedAt - state.tasksByDate[b].fetchedAt)
        for (const date of dates.slice(0, Math.max(0, dates.length - 30))) { delete state.tasksByDate[date]; delete state.rhythmsByDate[date] }
        state.loadedDate = action.meta.arg
        state.status = 'succeeded'
        if (Object.keys(state.completionsDuringRead).length) {
          syncChangedTasks(state, Object.values(state.completionsDuringRead).map((task) => mergeCompletion(state, task)), [], false)
        }
        state.completionsDuringRead = {}
        state.requestId = null
      })
      .addCase(fetchDay.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.requestId = null
        state.completionsDuringRead = {}
        state.status = state.initialized ? 'succeeded' : action.meta.aborted ? 'idle' : 'failed'
        state.tasksStatus = action.meta.aborted ? 'idle' : 'failed'
        state.error = action.meta.aborted ? null : action.payload?.message ?? 'Could not load your day.'
      })
      .addCase(syncGoalDeletedTasks, (state, action) => {
        syncChangedTasks(state, action.payload)
      })
      .addCase(timeRangesSaved, (state, action) => {
        const rhythm = action.payload
        syncRhythm(state, rhythm)
        if (state.activeDayStructure?.id === rhythm.id) state.activeDayStructure = rhythm
        state.requestId = null
        for (const cached of Object.values(state.tasksByDate)) cached.fetchedAt = 0
      })
      .addCase(localTimePreferencesChanged, (state) => {
        state.requestId = null
        for (const cached of Object.values(state.tasksByDate)) cached.fetchedAt = 0
        for (const rhythm of state.dayStructures) if (rhythm.localTimes) rhythm.timingDate = null
        if (state.activeDayStructure?.localTimes) state.activeDayStructure.timingDate = null
      })
      .addCase(setDayTaskCompletion.pending, (state, action) => {
        const { id, completedAt } = action.meta.arg
        state.pendingCompletions[id] = { completedAt, requestId: action.meta.requestId }
      })
      .addCase(setDayTaskCompletion.fulfilled, (state, action) => {
        const task = action.payload
        if (state.pendingCompletions[task.id]?.requestId !== action.meta.requestId) return
        delete state.pendingCompletions[task.id]
        if (state.requestId) state.completionsDuringRead[task.id] = task
        syncChangedTasks(state, [mergeCompletion(state, task)], [], false)
      })
      .addCase(setDayTaskCompletion.rejected, (state, action) => {
        const { id } = action.meta.arg
        if (state.pendingCompletions[id]?.requestId !== action.meta.requestId) return
        delete state.pendingCompletions[id]
      })
      .addCase(saveDayTask.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        syncChangedTasks(state, [action.payload])
      })
      .addCase(setTaskChecklistCompletion.pending, (state, action) => {
        const { taskId, itemId, completedAt } = action.meta.arg
        const pending = state.pendingCompletions[taskId] ??= { steps: {} }
        pending.steps[itemId] = { completedAt, requestId: action.meta.requestId }
      })
      .addCase(setTaskChecklistCompletion.fulfilled, (state, action) => {
        const task = action.payload
        if (!clearChecklistSave(state, action.meta)) return
        if (state.requestId) state.completionsDuringRead[task.id] = task
        syncChangedTasks(state, [mergeCompletion(state, task)], [], false)
      })
      .addCase(setTaskChecklistCompletion.rejected, (state, action) => {
        clearChecklistSave(state, action.meta)
      })
      .addCase(deleteDayTask.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        syncChangedTasks(state, [], [action.payload])
      })
      .addCase(reviewDayTasks.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        syncChangedTasks(state, action.payload.tasks, action.payload.deletedIds)
      })
      .addCase(updateDayOrder.fulfilled, (state, action) => {
        if (state.mutationRequestId === action.meta.requestId) syncChangedTasks(state, action.payload)
      })
      .addCase(chooseDayStructure.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        state.activeDayStructure = action.payload.rhythm
        syncRhythm(state, action.payload.rhythm)
        syncChangedTasks(state, action.payload.tasks)
      })
      .addCase(saveDayChunks.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        syncRhythm(state, action.payload.structure)
        if (state.activeDayStructure?.id === action.payload.structure.id) state.activeDayStructure = action.payload.structure
        unassignRemovedChunks(state, action.payload.removedIds)
      })
      .addCase(saveRhythmColor.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        const rhythm = state.dayStructures.find(({ id }) => id === action.payload.id)
        if (rhythm) { rhythm.colorDegree = action.payload.colorDegree; rhythm.name = action.payload.name }
        if (state.activeDayStructure?.id === action.payload.id) { state.activeDayStructure.colorDegree = action.payload.colorDegree; state.activeDayStructure.name = action.payload.name }
      })
      .addCase(deleteDayRhythm.fulfilled, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        const rhythm = state.dayStructures.find(({ id }) => id === action.payload)
        state.dayStructures = state.dayStructures.filter(({ id }) => id !== action.payload)
        if (state.activeDayStructure?.id === action.payload) state.activeDayStructure = null
        if (rhythm) unassignRemovedChunks(state, rhythm.chunks.map(({ id }) => id))
      })

    for (const thunk of [saveDayTask, deleteDayTask, reviewDayTasks, updateDayOrder, chooseDayStructure, saveDayChunks, saveRhythmColor, deleteDayRhythm]) {
      builder.addMatcher(thunk.pending.match, (state, action) => {
        state.mutationStatus = 'loading'
        state.mutationError = null
        state.mutationRequestId = action.meta.requestId
      })
      builder.addMatcher(thunk.fulfilled.match, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        state.mutationStatus = 'succeeded'
        state.mutationRequestId = null
      })
      builder.addMatcher(thunk.rejected.match, (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return
        state.mutationStatus = 'failed'
        // The Undo action reports its result through a toast, never a second page alert.
        state.mutationError = thunk === updateDayOrder && action.meta.arg?.restore
          ? null
          : action.payload ?? { message: 'Could not save your changes.', errors: {} }
        state.mutationRequestId = null
      })
    }
  },
})

function clearChecklistSave(state, { arg: { taskId, itemId }, requestId }) {
  const steps = state.pendingCompletions[taskId]?.steps
  if (steps?.[itemId]?.requestId !== requestId) return false
  delete steps[itemId]
  if (!Object.keys(steps).length) delete state.pendingCompletions[taskId]
  return true
}

function mergeCompletion(state, task) {
  const existing = state.tasksByDate[task.plannedDate]?.tasks.find(({ id }) => id === task.id)
  return existing ? { ...existing, completedAt: task.completedAt, pinned: task.pinned, checklistItems: task.checklistItems } : task
}

function syncRhythm(state, rhythm) {
  const index = state.dayStructures.findIndex(({ id }) => id === rhythm.id)
  if (index < 0) state.dayStructures.push(rhythm)
  else state.dayStructures[index] = rhythm
}

function unassignRemovedChunks(state, removedIds) {
  const removed = new Set(removedIds)
  const unassign = (tasks) => tasks.map((task) => removed.has(task.chunkId) ? { ...task, chunkId: null } : task)
  state.tasks = unassign(state.tasks)
  state.overdueTasks = unassign(state.overdueTasks)
  state.unscheduledTasks = unassign(state.unscheduledTasks)
  for (const cached of Object.values(state.tasksByDate)) cached.tasks = unassign(cached.tasks)
}

export const { clearDayMutationError, selectCachedDay, invalidateDay } = daySlice.actions
export default daySlice.reducer
