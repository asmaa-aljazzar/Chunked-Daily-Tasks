import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit'
import api from '../../api'
import { clearSessionUser, setSessionUser } from '../auth/authSlice'
import { dayRequestError, toTask } from '../day/dayApi'
import { saveDayTask, deleteDayTask, reviewDayTasks, setDayTaskCompletion, setTaskChecklistCompletion, updateDayOrder } from '../day/daySlice'

const toGoal = (goal) => ({ ...goal, tasks: (goal.tasks ?? []).map(toTask) })
export const fetchGoals = createAsyncThunk('goals/fetch', async (_, { signal, rejectWithValue, fulfillWithValue }) => {
  try { const { data } = await api.get('/api/goals', { signal }); return fulfillWithValue(data.goals.map(toGoal), { receivedAt: Date.now() }) }
  catch (error) { return rejectWithValue(dayRequestError(error, 'Could not load your goals. Try again.')) }
}, { condition: (_, { getState }) => {
  const { status, fetchedAt } = getState().goals
  return status !== 'loading' && (!fetchedAt || Date.now() - fetchedAt >= 60000)
} })
export const saveGoal = createAsyncThunk('goals/save', async ({ id, ...input }, { rejectWithValue }) => {
  try { const { data } = id == null ? await api.post('/api/goals', input) : await api.patch(`/api/goals/${id}`, input); return toGoal(data) }
  catch (error) { return rejectWithValue(dayRequestError(error, 'Could not save your goal. Try again.')) }
})
export const deleteGoal = createAsyncThunk('goals/delete', async ({ id, taskAction, targetGoalId }, { rejectWithValue }) => {
  try {
    const { data } = await api.delete(`/api/goals/${id}`, { data: { task_action: taskAction, target_goal_id: targetGoalId ?? null } })
    return { ...data, tasks: data.tasks.map(toTask) }
  } catch (error) { return rejectWithValue(dayRequestError(error, 'Could not delete this goal. Try again.')) }
})
const initialState = { items: [], status: 'idle', error: null, requestId: null, fetchedAt: null }
const goalsSlice = createSlice({
  name: 'goals', initialState,
  extraReducers: (builder) => builder
    .addCase(clearSessionUser, () => initialState)
    .addCase(setSessionUser, () => initialState)
    .addCase(fetchGoals.pending, (state, action) => { state.status = 'loading'; state.error = null; state.requestId = action.meta.requestId })
    .addCase(fetchGoals.fulfilled, (state, action) => { if (state.requestId !== action.meta.requestId) return; state.items = action.payload; state.status = 'ready'; state.requestId = null; state.fetchedAt = action.meta.receivedAt })
    .addCase(fetchGoals.rejected, (state, action) => { if (state.requestId !== action.meta.requestId) return; state.status = action.meta.aborted ? 'idle' : 'error'; state.error = action.payload; state.requestId = null })
    .addCase(saveGoal.fulfilled, (state, action) => { state.items = [action.payload, ...state.items.filter((goal) => goal.id !== action.payload.id)] })
    .addCase(deleteGoal.fulfilled, (state, action) => {
      state.items = state.items.filter((goal) => goal.id !== action.payload.id)
      for (const goal of state.items) {
        const changes = action.payload.tasks.filter((task) => String(task.goalId) === String(goal.id))
        const changedIds = new Set(action.payload.tasks.map((task) => task.id))
        goal.tasks = [...goal.tasks.filter((task) => !changedIds.has(task.id)), ...changes]
      }
    })
    .addCase(deleteDayTask.fulfilled, (state, action) => { for (const goal of state.items) goal.tasks = goal.tasks.filter((task) => task.id !== action.payload) })
    .addCase(updateDayOrder.fulfilled, (state, { payload }) => {
      for (const goal of state.items) {
        const changes = payload.filter((task) => task.goalId === goal.id)
        if (changes.length) goal.tasks = [...goal.tasks.filter((task) => !changes.some(({ id }) => id === task.id)), ...changes]
      }
    })
    .addCase(reviewDayTasks.fulfilled, (state, { payload }) => {
      const changed = new Set([...payload.deletedIds, ...payload.tasks.map((task) => task.id)])
      for (const goal of state.items) {
        goal.tasks = [
          ...goal.tasks.filter((task) => !changed.has(task.id)),
          ...payload.tasks.filter((task) => String(task.goalId) === String(goal.id)),
        ]
      }
    })
    .addMatcher(isAnyOf(saveDayTask.fulfilled, setDayTaskCompletion.fulfilled, setTaskChecklistCompletion.fulfilled), (state, action) => {
      for (const goal of state.items) {
        goal.tasks = goal.tasks.filter((task) => task.id !== action.payload.id)
        if (String(action.payload.goalId) === String(goal.id)) goal.tasks.push(action.payload)
      }
    }),
})
export default goalsSlice.reducer
