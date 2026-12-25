import { useLayoutEffect, useState } from 'react'

export function modalDraftKey(userId, name) {
  return userId ? `chunked:modal:${userId}:${name}` : null
}

export function clearModalDraft(key) {
  if (!key) return
  try {
    for (const entry of Object.keys(sessionStorage)) {
      if (entry.startsWith(`${key}:`)) sessionStorage.removeItem(entry)
    }
  } catch { /* Storage can be unavailable in this browser. */ }
}

export function useModalDraft(key, field, initial) {
  const entry = key ? `${key}:${field}` : null
  const [value, setValue] = useState(() => {
    try {
      const stored = entry && sessionStorage.getItem(entry)
      if (stored != null && entry) return JSON.parse(stored)
    } catch { /* Fall back to the initial value. */ }
    return typeof initial === 'function' ? initial() : initial
  })

  useLayoutEffect(() => {
    if (!entry) return
    try {
      sessionStorage.setItem(entry, JSON.stringify(value))
    } catch {
      function warnBeforeLeaving(event) {
        event.preventDefault()
        event.returnValue = true
      }
      window.addEventListener('beforeunload', warnBeforeLeaving)
      return () => window.removeEventListener('beforeunload', warnBeforeLeaving)
    }
  }, [entry, value])

  return [value, setValue]
}
