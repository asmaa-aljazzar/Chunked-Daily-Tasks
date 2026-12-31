// Redux is a JS library for predictable and maintainable global state management.

import { configureStore } from '@reduxjs/toolkit'
import authReducer from './slices/authSlice.js'
import dayReducer from './slices/daySlice.js'
import goalsReducer from './slices/goalsSlice.js'
import habitsReducer from './slices/habitsSlice.js'
import aiUsageReducer, { fetchAiUsage, setAiUsage } from './slices/aiUsageSlice.js'
import api from '../api'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    day: dayReducer,
    goals: goalsReducer,
    habits: habitsReducer,
    aiUsage: aiUsageReducer,
  },
})

// Every AI response updates the same allowance shown across the app.
api.interceptors.request.use((config) => {
  config.sessionUserId = store.getState().auth.user?.id
  config.betaRevision = store.getState().auth.betaRevision
  return config
})
function syncAiUsage(response) {
  if (!response || response.config?.sessionUserId !== store.getState().auth.user?.id || response.config?.betaRevision !== store.getState().auth.betaRevision) return
  if (response.data?.usage) store.dispatch(setAiUsage(response.data.usage))
  if (response.config?.method === 'post' && /\/api\/(tasks\/(suggestions|ideas|placement-suggestions)|habits\/advice|day-structures\/(suggestions|\d+\/chunks\/suggestions)|admin\/themes\/suggest-palette)$/.test(response.config.url)) {
    store.dispatch(fetchAiUsage())
  }
}
api.interceptors.response.use((response) => {
  syncAiUsage(response)
  return response
}, (error) => {
  syncAiUsage(error.response)
  return Promise.reject(error)
})
