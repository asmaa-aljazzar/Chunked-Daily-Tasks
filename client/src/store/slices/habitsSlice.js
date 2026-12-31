import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import api from '../../api'
import { clearSessionUser, setSessionUser } from './authSlice.js'
import { dayRequestError } from '../../features/day/dayApi'
import { weekStart } from '../../features/habits/habitTracking'

export const fetchHabits = createAsyncThunk('habits/fetch', async (range, { signal, rejectWithValue }) => {
  try {
    const params = range ? (range.length === 10 ? { week: range } : { month: range }) : undefined
    const { data } = await api.get('/api/habits', { signal, params })
    return data
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not load your habits.'))
  }
}, { condition: (range, { getState }) => {
  const { loadId, requestedRange, pending, checkIns } = getState().habits
  return !pending && !Object.keys(checkIns).length && (!loadId || requestedRange !== range)
} })

export const saveHabit = createAsyncThunk('habits/save', async ({ id, checkIn, ...input }, { rejectWithValue }) => {
  try {
    if (checkIn) {
      const { data } = await api.put(`/api/habits/${id}/check-in`, checkIn)
      return data
    }
    const { data } = id ? await api.patch(`/api/habits/${id}`, input) : await api.post('/api/habits', input)
    return data
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not save your change. Try again.'))
  }
}, { condition: ({ id, checkIn }, { getState }) => {
  const { pending, loadId, checkIns } = getState().habits
  if (loadId || checkIns[id]) return false
  return checkIn ? pending?.id !== id : !pending
} })

export const deleteHabit = createAsyncThunk('habits/delete', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/api/habits/${id}`)
    return id
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not delete this habit. Try again.'))
  }
}, { condition: (id, { getState }) => {
  const { pending, loadId, checkIns } = getState().habits
  return !pending && !loadId && !checkIns[id]
} })

export const manageHabitList = createAsyncThunk('habits/manageList', async ({ ids, remove }, { rejectWithValue }) => {
  try {
    if (remove) await api.delete('/api/habits/bulk', { data: { ids } })
    else await api.patch('/api/habits/reorder', { ids })
    return { ids, remove }
  } catch (error) {
    return rejectWithValue(dayRequestError(error, 'Could not update the habit list.'))
  }
}, { condition: (_, { getState }) => {
  const { pending, loadId, checkIns } = getState().habits
  return !pending && !loadId && !Object.keys(checkIns).length
} })

const initialState = { items: [], month: null, week: null, today: null, loadId: null, requestedRange: null, pending: null, checkIns: {}, error: null }

function clearWrite(state, { arg, requestId }) {
  if (arg.checkIn) {
    if (state.checkIns[arg.id]?.requestId !== requestId) return false
    delete state.checkIns[arg.id]
  } else {
    if (state.pending?.requestId !== requestId) return false
    state.pending = null
  }
  return true
}

const habitsSlice = createSlice({
  name: 'habits',
  initialState,
  extraReducers: (builder) => builder
    .addCase(setSessionUser, () => initialState)
    .addCase(clearSessionUser, () => initialState)
    .addCase(manageHabitList.pending, (state, { meta }) => { state.pending = { requestId: meta.requestId } })
    .addCase(manageHabitList.fulfilled, (state, { payload, meta }) => {
      if (!clearWrite(state, meta)) return
      const positions = new Map(payload.ids.map((id, index) => [id, index]))
      if (payload.remove) state.items = state.items.filter(({ id }) => !positions.has(id))
      else {
        for (const habit of state.items) if (positions.has(habit.id)) habit.sort_order = positions.get(habit.id)
        state.items.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      }
    })
    .addCase(manageHabitList.rejected, (state, { meta }) => { clearWrite(state, meta) })
    .addCase(fetchHabits.pending, (state, { meta }) => {
      state.loadId = meta.requestId
      state.requestedRange = meta.arg
      state.error = null
    })
    .addCase(fetchHabits.fulfilled, (state, { payload, meta }) => {
      if (state.loadId !== meta.requestId) return
      state.loadId = null
      state.items = payload.habits
      state.month = payload.month
      state.week = payload.week
      state.today = payload.today
    })
    .addCase(fetchHabits.rejected, (state, { payload, meta }) => {
      if (state.loadId !== meta.requestId) return
      state.loadId = null
      state.error = payload
    })
    .addCase(saveHabit.pending, (state, { meta }) => {
      const { id, checkIn } = meta.arg
      if (checkIn) state.checkIns[id] = { requestId: meta.requestId, ...checkIn }
      else state.pending = { requestId: meta.requestId, id }
    })
    .addCase(saveHabit.fulfilled, (state, { payload, meta }) => {
      if (!clearWrite(state, meta)) return
      const { completion, ...habit } = payload
      const index = state.items.findIndex((habit) => habit.id === payload.id)
      if (index === -1) {
        state.items.push({ ...habit, completions: [] })
        return
      }
      let completions = state.items[index].completions
      const date = meta.arg.checkIn?.date
      if (date && (state.week ? weekStart(date) === state.week : date.slice(0, 7) === state.month)) {
        completions = completions.filter((entry) => entry.completed_on !== date)
        if (completion) completions.push(completion)
      }
      state.items[index] = { ...habit, completions }
    })
    .addCase(saveHabit.rejected, (state, { meta }) => {
      clearWrite(state, meta)
    })
    .addCase(deleteHabit.fulfilled, (state, { payload }) => {
      state.items = state.items.filter((habit) => habit.id !== payload)
      delete state.checkIns[payload]
    }),
})

export default habitsSlice.reducer
