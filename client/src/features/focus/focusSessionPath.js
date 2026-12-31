export function focusSessionPath(pathname, retainedPath = null) {
  return /^\/focus-room(?:\/[^/]+)?\/?$/.test(pathname) ? pathname.replace(/\/$/, '') : retainedPath
}

// A floating timer is opened by an active session, not by its ticking state.
// Keep it open through pauses, phase changes and route changes until dismissed.
export function nextFloatingTimerState(previous, path, snapshot, inRoom) {
  const sameRoom = previous?.path === path
  const active = Boolean(snapshot?.time && (snapshot.running || snapshot.paused))
  const startInRoom = inRoom && snapshot?.running && !previous?.snapshot?.running
  return {
    path,
    snapshot,
    open: sameRoom ? (previous.open || active) : active,
    dismissed: sameRoom ? previous.dismissed && !startInRoom : false,
  }
}

export function showFloatingTimer(state, path, inRoom) {
  return Boolean(!inRoom && path && state?.path === path && state.open && !state.dismissed && state.snapshot?.time)
}
