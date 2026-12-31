import { useEffect, useState } from 'react'
import { queueFocusCompletion, syncFocusHistory } from './focusHistory'
import { resizeTimer,normalizeFocusMinutes,applyFocusDefault } from './timerMath'

export const focusDefaults = { focus: 25, short: 5, long: 15, interval: 4, goal: 4, autoStart: false, scope: 'day', cues: true, clockTick: false }
export const phases = { focus: 'Focus', short: 'Short break', long: 'Long break' }

function newTimer(mode, settings, completed = 0) {
  const duration = settings[mode] * 60000
  return { mode, completed, duration, remaining: duration, endsAt: null, key: crypto.randomUUID() }
}

function readRoom(key,preferred) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key))
    if (saved?.settings && saved?.timer) return applyFocusDefault({
      ...saved, settings: { ...focusDefaults, ...saved.settings }, timer: { ...newTimer(saved.timer.mode, saved.settings), ...saved.timer },
    },preferred)
  } catch { /* A fresh room is available if storage is unavailable. */ }
  const settings={...focusDefaults,focus:normalizeFocusMinutes(preferred)}
  return { settings, timer: newTimer('focus', settings),defaultFocusMinutes:settings.focus }
}

export default function useFocusTimer(userId,preferred) {
  const key = `chunked:focus-room:${userId}`
  const [room, setRoom] = useState(() => readRoom(key,preferred))
  const [now, setNow] = useState(Date.now)
  const { settings, timer } = room
  const { endsAt } = timer
  // Reconcile an updated preference before rendering the timer. Running and paused
  // sessions retain their durations; applyFocusDefault only resizes idle timers.
  if (room.defaultFocusMinutes !== normalizeFocusMinutes(preferred)) {
    setRoom(applyFocusDefault(room, preferred))
  }

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(room)) } catch { /* Keep the current room in memory. */ }
  }, [key, room])

  useEffect(() => {
    const sync = () => syncFocusHistory(userId).catch(() => {})
    sync()
    window.addEventListener('online', sync)
    return () => window.removeEventListener('online', sync)
  }, [userId])

  useEffect(() => {
    if (endsAt === null) return
    function tick() {
      const time = Date.now()
      setNow(time)
      if (time < endsAt) return
      if (timer.mode === 'focus') {
        queueFocusCompletion(userId, { key: timer.key, seconds: timer.duration / 1000, ended_at: Math.floor(endsAt / 1000) })
      }
      setRoom((current) => {
        const { settings, timer } = current
        if (timer.endsAt !== endsAt) return current
        const focused = timer.mode === 'focus'
        const completed = timer.completed + Number(focused)
        const mode = focused ? (completed % settings.interval === 0 ? 'long' : 'short') : 'focus'
        const next = newTimer(mode, settings, completed)
        if (settings.autoStart && !(focused && completed === settings.goal)) next.endsAt = time + next.remaining
        return { ...current,settings, timer: next }
      })
    }
    const interval = window.setInterval(tick, 200)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [endsAt, timer.key, timer.mode, timer.duration, userId])

  function toggle() {
    const time = Date.now()
    setNow(time)
    setRoom((current) => {
      const { timer } = current
      if (timer.endsAt !== null && timer.endsAt <= time) return current
      const next = timer.endsAt === null
        ? { ...timer, endsAt: time + timer.remaining }
        : { ...timer, endsAt: null, remaining: timer.endsAt - time }
      return { ...current, timer: next }
    })
  }

  function selectMode(mode) {
    setRoom((current) => ({ ...current, timer: newTimer(mode, current.settings, current.timer.completed) }))
  }

  function updateSettings(settings) {
    setRoom((current) => {
      const merged = { ...current.settings, ...settings }
      return { ...current,settings: merged, timer: resizeTimer(current.timer, merged[current.timer.mode] * 60000, Date.now()) }
    })
  }

  function resetToday() { setRoom((current) => ({ ...current,settings: current.settings, timer: newTimer('focus', current.settings, 0) })) }

  const seconds = Math.ceil(Math.max(0, endsAt === null ? timer.remaining : endsAt - now) / 1000)
  return { settings, timer, seconds, running: endsAt !== null, toggle, selectMode, updateSettings, resetToday }
}
