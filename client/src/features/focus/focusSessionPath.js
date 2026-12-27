export function focusSessionPath(pathname, retainedPath = null) {
  return /^\/focus-room(?:\/[^/]+)?\/?$/.test(pathname) ? pathname.replace(/\/$/, '') : retainedPath
}
