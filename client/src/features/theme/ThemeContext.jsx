import { createContext, useContext, useState } from 'react'
import { useStore } from 'react-redux'
import api from '../../api'

const ThemeContext = createContext(null)
const pendingWrites = new WeakMap()

export function themeFromResponse(data) {
  return data.themes.find((theme) => String(theme.id) === String(data.theme_id)) ?? null
}

export function ThemeProvider({ user, children }) {
  const store = useStore()
  const [activeTheme, setActiveTheme] = useState(() => user?.appearance?.theme ?? null)
  const [mode, setMode] = useState(() => user?.appearance?.mode === 'dark' ? 'dark' : 'light')

  function saveThemePreference(changes) {
    if (!user) return Promise.reject(new Error('Sign in to save your theme.'))
    if (changes.theme_mode) setMode(changes.theme_mode)

    // Persist rapid changes in the order they were chosen.
    const isCurrentSession = () => store.getState().auth.user === user
    const write = Promise.resolve(pendingWrites.get(user)).catch(() => {}).then(async () => {
      if (!isCurrentSession()) return
      const save = () => api.patch('/api/user/settings/theme', changes)
      const { data } = await save().catch(async (error) => {
        if (error.response?.status !== 419 || !isCurrentSession()) throw error
        await api.get('/sanctum/csrf-cookie')
        if (!isCurrentSession()) throw error
        return save()
      })
      if (isCurrentSession()) setActiveTheme(themeFromResponse(data))
    })
    pendingWrites.set(user, write)
    return write
  }

  return <ThemeContext.Provider value={{ activeTheme, mode, setActiveTheme, saveThemePreference }}>
    {children}
  </ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
