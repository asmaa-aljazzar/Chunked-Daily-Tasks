import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import api from '../../api'
import { clearSessionUser, setSessionUser, updateBetaTestAccess } from './authSlice.js'

export const fetchAiUsage = createAsyncThunk('aiUsage/fetch', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/api/ai/usage')
    return data.usage
  } catch {
    return rejectWithValue('Could not load AI allowance.')
  }
}, { condition: (_, { getState }) => Boolean(getState().auth.user) && getState().aiUsage.status !== 'loading' })

const initialState = { usage: null, status: 'idle', requestId: null }
function updateUsage(state, usage) {
  if (state.usage && state.usage.usage_date > usage.usage_date) return
  if (usage.unlimited) {
    state.usage = { ...usage, used: 0, remaining: null }
    return
  }
  // A slower concurrent response must not put consumed requests back.
  const used = state.usage?.usage_date === usage.usage_date ? Math.max(state.usage.used, usage.used) : usage.used
  state.usage = { ...usage, used, remaining: Math.max(0, usage.limit - used) }
}

const aiUsageSlice = createSlice({
  name: 'aiUsage',
  initialState,
  reducers: { setAiUsage(state, action) { updateUsage(state, action.payload) } },
  extraReducers: (builder) => {
    builder
      .addCase(clearSessionUser, () => initialState)
      .addCase(setSessionUser, () => initialState)
      .addCase(updateBetaTestAccess, (state) => { state.requestId = null; state.status = 'idle' })
      .addCase(fetchAiUsage.pending, (state, action) => { state.status = 'loading'; state.requestId = action.meta.requestId })
      .addCase(fetchAiUsage.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        updateUsage(state, action.payload)
        state.status = 'ready'
        state.requestId = null
      })
      .addCase(fetchAiUsage.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'error'
        state.requestId = null
      })
  },
})

export const { setAiUsage } = aiUsageSlice.actions
export default aiUsageSlice.reducer
