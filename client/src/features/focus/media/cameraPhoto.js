export const photoEffectPattern = /^photo:[1-9][0-9]{0,14}$/
export function safeCommonsImage(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && ['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname)
      && (url.pathname.startsWith('/wikipedia/commons/') || url.pathname.startsWith('/commons/')) ? url.href : null
  } catch { return null }
}
export function safeCommonsPage(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'commons.wikimedia.org'
      && !url.username && !url.password && !url.port && url.pathname.startsWith('/wiki/') ? url.href : null
  } catch { return null }
}
export function cameraPhoto(value) {
  const id = String(value?.id ?? '')
  if (!photoEffectPattern.test('photo:' + id)) return null
  const url = safeCommonsImage(value.url), thumbnail = safeCommonsImage(value.thumbnail), source = safeCommonsPage(value.source_url)
  if (!url || !thumbnail || !source) return null
  return { ...value, id, url, thumbnail, source_url: source, effect: 'photo:' + id }
}
