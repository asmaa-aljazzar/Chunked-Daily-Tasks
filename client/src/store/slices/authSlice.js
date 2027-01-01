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
    appearanceRevision: 0,
    betaRevision: 0,
    requestBetaRevision: 0,
    requestAppearanceRevision: 0,
  },
  reducers: {
    setSessionUser(state, action) { // action 1: “The user signed in; save their information.”
      state.requestId = null
      state.status = 'ready'
      state.user = action.payload
      state.error = null
    },
    updateBetaTestAccess(state, { payload: { userId, enabled } }) {
      if (state.user?.id === userId) {
        state.user.beta_test_access = enabled === true
        state.betaRevision++
      }
    },
    updateChunkCountdown(state, {payload:{userId,enabled}}) { if(state.user?.id===userId) state.user.show_chunk_remaining_time=enabled===true },
    updateSavedLanguage(state, { payload: { userId, language } }) {
      if (state.user?.id === userId && ['en', 'ar'].includes(language)) state.user.language = language
    },
    updateSavedPreferences(state, { payload: { userId, preferences } }) {
      if (state.user?.id !== userId) return
      state.user.language = preferences.language
      state.user.timezone = preferences.timezone
      state.user.default_focus_minutes=preferences.answers?.focus_minutes??25
      state.user.onboarding = { completed: preferences.completed, skipped: preferences.skipped }
    },
    updateSavedAppearance(state, { payload: { userId, appearance } }) {
      if (state.user?.id === userId) {state.user.appearance = appearance;state.appearanceRevision++}
    },
    updateSavedSproutStyle(state, {payload:{userId,style}}) {
      if(state.user?.id===userId)state.user.sprout_style=style
    },
    updateSavedProfile(state, {payload:{userId,name,avatar_url}}) {
      if(state.user?.id===userId){
        if(name!==undefined)state.user.name=name
        if(avatar_url!==undefined)state.user.avatar_url=avatar_url
      }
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
        state.requestAppearanceRevision = state.appearanceRevision
        state.requestBetaRevision = state.betaRevision
        if (!state.user) state.status = 'checking'
        state.error = null
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.requestId = null
        state.status = 'ready'
        const preserveAppearance=state.user?.id===action.payload?.id&&state.appearanceRevision!==state.requestAppearanceRevision
                const preserveBeta = state.user?.id === action.payload?.id && state.betaRevision !== state.requestBetaRevision
        const beta = state.user?.beta_test_access
        state.user = preserveAppearance?{...action.payload,appearance:state.user.appearance}:action.payload
        if (preserveBeta) state.user.beta_test_access = beta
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

export const { setSessionUser, clearSessionUser, updateBetaTestAccess, updateSavedLanguage, updateSavedPreferences, updateSavedAppearance, updateSavedProfile, updateSavedSproutStyle, updateChunkCountdown } = authSlice.actions
export default authSlice.reducer
