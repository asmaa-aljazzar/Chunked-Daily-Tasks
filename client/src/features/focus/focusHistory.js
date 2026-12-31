import api from '../../api'

const storageKey = (userId) => `chunked:focus-history:${userId}`
const inFlight = new Map()

function pending(userId) {
  try { return JSON.parse(localStorage.getItem(storageKey(userId))) ?? [] } catch { return [] }
}

export async function syncFocusHistory(userId) {
  if (!userId) return
  if (inFlight.has(userId)) return inFlight.get(userId)
  const request = (async () => {
    for (const entry of pending(userId)) {
      await api.post('/api/focus-history', entry)
      localStorage.setItem(storageKey(userId), JSON.stringify(pending(userId).filter(({ key }) => key !== entry.key)))
      window.dispatchEvent(new CustomEvent('chunked:focus-history-synced', { detail: { userId } }))
    }
  })().finally(() => inFlight.delete(userId))
  inFlight.set(userId, request)
  return request
}

export function queueFocusCompletion(userId, entry) {
  try {
    const entries = pending(userId)
    if (!entries.some(({ key }) => key === entry.key)) {
      localStorage.setItem(storageKey(userId), JSON.stringify([...entries, entry]))
    }
    syncFocusHistory(userId).catch(() => {})
  } catch {
    api.post('/api/focus-history', entry).catch(() => {})
  }
}
