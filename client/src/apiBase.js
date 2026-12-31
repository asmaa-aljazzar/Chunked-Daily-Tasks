// Keep the API on the same loopback hostname as the local browser. Cookies
// for localhost and 127.0.0.1 are distinct, even on the same computer.
export function resolveApiBaseUrl({ configured, development, hostname }) {
  if (configured) return configured
  if (!development) return undefined
  return hostname === 'localhost'
    ? 'http://localhost:8000'
    : 'http://127.0.0.1:8000'
}
