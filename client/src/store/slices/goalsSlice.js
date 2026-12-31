import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit'
import api from '../../api'
import { clearSessionUser, setSessionUser, fetchCurrentUser } from './authSlice.js'
import { dayRequestError, toTask } from '../../features/day/dayApi'
import { saveDayTask, deleteDayTask, reviewDayTasks, setDayTaskCompletion, setTaskChecklistCompletion, updateDayOrder, syncGoalDeletedTasks } from './daySlice.js'

const toGoal = (goal) => ({ ...goal, tasks: (goal.tasks ?? []).map(toTask) })
const sessionChanged = { message: 'The session changed. Please try again.', errors: {} }
const ownsWrite = (getState, requestId, userId) => Boolean(userId != null && getState().auth.user?.id === userId && getState().goals.pendingWrites[requestId])
export const fetchGoals = createAsyncThunk('goals/fetch', async (_, { signal, rejectWithValue, fulfillWithValue }) => {
  try { const { data } = await api.get('/api/goals', { signal }); return fulfillWithValue(data.goals.map(toGoal), { receivedAt: Date.now() }) }
  catch (error) { return rejectWithValue(dayRequestError(error, 'Could not load your goals. Try again.')) }
}, { condition: (_, { getState }) => {
  const { status, fetchedAt } = getState().goals
  return status !== 'loading' && (!fetchedAt || Date.now() - fetchedAt >= 60000)
} })
export const saveGoal = createAsyncThunk('goals/save', async ({ id, ...input }, { rejectWithValue, getState, requestId, signal }) => {
  const userId = getState().auth.user?.id
  try {
    if (!ownsWrite(getState, requestId, userId)) return rejectWithValue(sessionChanged)
    const { data } = id == null ? await api.post('/api/goals', input, { signal }) : await api.patch(`/api/goals/${id}`, input, { signal })
    if (!ownsWrite(getState, requestId, userId)) return rejectWithValue(sessionChanged)
    return toGoal(data)
  }
  catch (error) { return rejectWithValue(dayRequestError(error, 'Could not save your goal. Try again.')) }
})
export const deleteGoal = createAsyncThunk('goals/delete', async ({ id, taskAction, targetGoalId }, { rejectWithValue, getState, requestId, signal, dispatch }) => {
  const userId = getState().auth.user?.id
  try {
    if (!ownsWrite(getState, requestId, userId)) return rejectWithValue(sessionChanged)
    const { data } = await api.delete(`/api/goals/${id}`, { data: { task_action: taskAction, target_goal_id: targetGoalId ?? null }, signal })
    if (!ownsWrite(getState, requestId, userId)) return rejectWithValue(sessionChanged)
    const result = { ...data, tasks: data.tasks.map(toTask) }
    dispatch(syncGoalDeletedTasks(result.tasks))
    return result
  } catch (error) { return rejectWithValue(dayRequestError(error, 'Could not delete this goal. Try again.')) }
})
const initialState = { items: [], status: 'idle', error: null, requestId: null, fetchedAt: null, pendingWrites: {}, sessionUserId: null, sessionCheckId: null }
const trackedWrites = [saveGoal, deleteGoal, saveDayTask, deleteDayTask, reviewDayTasks, setDayTaskCompletion, setTaskChecklistCompletion, updateDayOrder]
const goalsSlice = createSlice({
  name: 'goals', initialState,
  extraReducers: (builder) => builder
    .addCase(clearSessionUser, () => initialState)
    .addCase(setSessionUser, (_, action) => ({ ...initialState, sessionUserId: action.payload?.id ?? null }))
    .addCase(fetchCurrentUser.pending, (state, action) => { state.sessionCheckId = action.meta.requestId })
    .addCase(fetchCurrentUser.fulfilled, (state, action) => {
      if (state.sessionCheckId !== action.meta.requestId) return
      const sessionUserId = action.payload?.id ?? null
      if (state.sessionUserId !== sessionUserId) return { ...initialState, sessionUserId }
      state.sessionCheckId = null
    })
    .addCase(fetchCurrentUser.rejected, (state, action) => {
      if (state.sessionCheckId !== action.meta.requestId) return
      if (action.payload?.unauthenticated || (!action.meta.aborted && !action.meta.arg?.refresh)) return initialState
      state.sessionCheckId = null
    })
    .addCase(fetchGoals.pending, (state, action) => { state.status = 'loading'; state.error = null; state.requestId = action.meta.requestId })
    .addCase(fetchGoals.fulfilled, (state, action) => { if (state.requestId !== action.meta.requestId) return; state.items = action.payload; state.status = 'ready'; state.requestId = null; state.fetchedAt = action.meta.receivedAt })
    .addCase(fetchGoals.rejected, (state, action) => { if (state.requestId !== action.meta.requestId) return; state.status = action.meta.aborted ? 'idle' : 'error'; state.error = action.payload; state.requestId = null })
    .addCase(saveGoal.fulfilled, (state, action) => { if (!state.pendingWrites[action.meta.requestId]) return; state.items = [action.payload, ...state.items.filter((goal) => goal.id !== action.payload.id)] })
    .addCase(deleteGoal.fulfilled, (state, action) => {
      if (!state.pendingWrites[action.meta.requestId]) return
      state.items = state.items.filter((goal) => goal.id !== action.payload.id)
      for (const goal of state.items) {
        const changes = action.payload.tasks.filter((task) => String(task.goalId) === String(goal.id))
        const changedIds = new Set(action.payload.tasks.map((task) => task.id))
        goal.tasks = [...goal.tasks.filter((task) => !changedIds.has(task.id)), ...changes]
      }
    })
    .addCase(deleteDayTask.fulfilled, (state, action) => { if (!state.pendingWrites[action.meta.requestId]) return; for (const goal of state.items) goal.tasks = goal.tasks.filter((task) => task.id !== action.payload) })
    .addCase(updateDayOrder.fulfilled, (state, { payload, meta }) => {
      if (!state.pendingWrites[meta.requestId]) return
      for (const goal of state.items) {
        const changes = payload.filter((task) => task.goalId === goal.id)
        if (changes.length) goal.tasks = [...goal.tasks.filter((task) => !changes.some(({ id }) => id === task.id)), ...changes]
      }
    })
    .addCase(reviewDayTasks.fulfilled, (state, { payload, meta }) => {
      if (!state.pendingWrites[meta.requestId]) return
      const changed = new Set([...payload.deletedIds, ...payload.tasks.map((task) => task.id)])
      for (const goal of state.items) {
        goal.tasks = [
          ...goal.tasks.filter((task) => !changed.has(task.id)),
          ...payload.tasks.filter((task) => String(task.goalId) === String(goal.id)),
        ]
      }
    })
    .addMatcher(isAnyOf(saveDayTask.fulfilled, setDayTaskCompletion.fulfilled, setTaskChecklistCompletion.fulfilled), (state, action) => {
      if (!state.pendingWrites[action.meta.requestId]) return
      for (const goal of state.items) {
        goal.tasks = goal.tasks.filter((task) => task.id !== action.payload.id)
        if (String(action.payload.goalId) === String(goal.id)) goal.tasks.push(action.payload)
      }
    })
    .addMatcher(isAnyOf(...trackedWrites.map(thunk => thunk.pending)), (state, action) => { state.pendingWrites[action.meta.requestId] = true })
    .addMatcher(isAnyOf(...trackedWrites.flatMap(thunk => [thunk.fulfilled, thunk.rejected])), (state, action) => { delete state.pendingWrites[action.meta.requestId] }),
})
export default goalsSlice.reducer
