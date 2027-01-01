export function formatAdminDate(value, { time = false } = {}) {
  if (value == null || value === '' || typeof value === 'boolean') return 'Unknown'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 2000) return 'Unknown'
  return time ? date.toLocaleString() : date.toLocaleDateString()
}