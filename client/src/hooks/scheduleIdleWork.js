// Optional startup work should not compete with the first page paint.
export function scheduleIdleWork(callback, timeout = 2200) {
  let cancelled = false
  const run = () => { if (!cancelled) callback() }
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout })
    return () => { cancelled = true; window.cancelIdleCallback?.(id) }
  }
  const id = window.setTimeout(run, Math.min(timeout, 500))
  return () => { cancelled = true; window.clearTimeout(id) }
}
