import { useEffect, useLayoutEffect, useState } from 'react'
import './publicTheme.css'

const key = 'chunked:public-theme'
const eventName = 'chunked:public-theme-change'
let memoryChoice = null
const valid = value => value === 'light' || value === 'dark'
function choice() {
  try { const saved = localStorage.getItem(key); return valid(saved) ? saved : memoryChoice }
  catch { return memoryChoice }
}
function currentMode() {
  return choice() ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
}

export default function usePublicTheme() {
  const [mode, setMode] = useState(currentMode)
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.publicTheme = mode
    return () => { if (root.dataset.publicTheme === mode) delete root.dataset.publicTheme }
  }, [mode])
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => setMode(currentMode())
    const storage = event => {
      if (event.key !== key && event.key !== null) return
      memoryChoice = valid(event.newValue) ? event.newValue : null
      update()
    }
    const systemChanged = () => { if (!choice()) update() }
    window.addEventListener(eventName, update)
    window.addEventListener('storage', storage)
    system.addEventListener('change', systemChanged)
    return () => {
      window.removeEventListener(eventName, update)
      window.removeEventListener('storage', storage)
      system.removeEventListener('change', systemChanged)
    }
  }, [])
  function toggle() {
    memoryChoice = mode === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem(key, memoryChoice) } catch { /* The in-memory choice still survives navigation. */ }
    setMode(memoryChoice)
    window.dispatchEvent(new Event(eventName))
  }
  return { mode, toggle }
}
