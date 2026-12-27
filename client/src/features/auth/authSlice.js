// The “slice” is just Redux Toolkit’s way to keep the auth state,
// its reducer, and its related actions together in one file.

// Initial state — what that feature’s data looks like at first.
// Actions and reducers — how to change that data.
// Async actions — when it needs to load or save data through Axios.
// Extra reducers — how to update state while an async action is loading, succeeds, or fails.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
// createSlice creates the auth state, reducer, and normal actions.
// createAsyncThunk helps Redux handle work that takes time, like an API request.
import api from '../../api'


// dispatch(setSessionUser(userFromServer)) sends the action.
// Redux passes the action and current auth state to the reducer.
// The reducer reads the user from action.payload and updates the state.
// The store now has the signed-in user, so any component reading auth state can access it.

// fetchCurrentUser asks Laravel: “Is there a signed-in user for this session?”
export const fetchCurrentUser = createAsyncThunk(
  'auth/fetchCurrentUser', // async action
  async (_, { signal, rejectWithValue }) => {
    try {
      const { data } = await api.get('/api/user', { signal, timeout: 8000 })
      return data
    } catch (error) {
      // If Laravel responds with 401, that means the visitor isn’t signed in
      if (error.response?.status === 401) {
        return rejectWithValue({ unauthenticated: true })
      }

      return rejectWithValue({
        message: 'Could not check your session.',
      })
    }
  },
  {
    // The root session check belongs to the app, including StrictMode remounts.
    condition: (options, { getState }) => !getState().auth.requestId && (options?.refresh || getState().auth.status !== 'ready'),
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    status: 'checking',
    user: null,
    error: null,
    requestId: null,
  },
  reducers: {
    setSessionUser(state, action) { // action 1: “The user signed in; save their information.”
      state.requestId = null
      state.status = 'ready'
      state.user = action.payload
      state.error = null
    },
    clearSessionUser(state) { // action 2: “The user signed out; remove their information.”
      state.requestId = null
      state.status = 'ready'
      state.user = null
      state.error = null
    },
  },
  extraReducers: (builder) => {
    //    Handling the server check’s three outcomes
    //     .addCase(fetchCurrentUser.pending, ...)
    //     .addCase(fetchCurrentUser.fulfilled, ...)
    //     .addCase(fetchCurrentUser.rejected, ...)
    builder
      .addCase(fetchCurrentUser.pending, (state, action) => {
        state.requestId = action.meta.requestId
        if (!state.user) state.status = 'checking'
        state.error = null
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.requestId = null
        state.status = 'ready'
        state.user = action.payload
      })
      .addCase(fetchCurrentUser.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.requestId = null
        if (action.meta.aborted) {
          state.status = 'idle'
          state.error = null
          return
        }
        if (action.meta.arg?.refresh && state.user && !action.payload?.unauthenticated) {
          state.status = 'ready'
          state.error = action.payload?.message ?? null
          return
        }
        state.status = action.payload?.unauthenticated ? 'ready' : 'error'
        state.user = null
        state.error = action.payload?.message ?? null
      })
  },
})

export const { setSessionUser, clearSessionUser } = authSlice.actions
export default authSlice.reducer
