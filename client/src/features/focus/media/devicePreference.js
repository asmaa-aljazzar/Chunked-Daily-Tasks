export function cleanDeviceId(value) {
  return typeof value === 'string' && !['[object Promise]', 'undefined', 'null'].includes(value) ? value : ''
}

export async function cameraDeviceId(track, fallback = '') {
  const safeFallback = cleanDeviceId(await Promise.resolve(fallback).catch(() => ''))
  try { return cleanDeviceId(await track?.getDeviceId?.()) || safeFallback }
  catch { return safeFallback }
}
