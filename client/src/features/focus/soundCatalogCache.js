export const catalogScope = (userId, premium) => String(userId) + ':' + (premium ? 'premium' : 'free')

// Keep only metadata, never authentication data or downloaded audio blobs.
// Short freshness avoids repeated requests, and stale data can cover a slow refresh.
export function createSoundCatalogCache(fetchCatalog, { storage, now = Date.now, ttl = 120000, staleLimit = 12*60*60*1000 } = {}) {
  const memory = new Map()
  const inFlight = new Map()
  const key = scope => 'chunked:focus-sound-catalog:v1:' + scope
  function getStorage() { try { return storage ?? globalThis.sessionStorage } catch { return null } }
  function read(userId, premium) {
    if(userId == null) return null
    const scope = catalogScope(userId, premium)
    let entry = memory.get(scope)
    if(!entry) {
      try { entry = JSON.parse(getStorage()?.getItem(key(scope)) ?? 'null') } catch {}
    }
    if(!entry || entry.scope !== scope || !Array.isArray(entry.tracks) || !Number.isFinite(entry.savedAt)) return null
    if(now()-entry.savedAt > staleLimit || entry.savedAt > now()) return null
    memory.set(scope, entry)
    return entry
  }
  function clear(userId, premium) {
    const scope = catalogScope(userId, premium)
    memory.delete(scope)
    try { getStorage()?.removeItem(key(scope)) } catch {}
  }
  function load(userId, premium, { force=false }={}) {
    if(userId == null) return Promise.resolve(null)
    const scope = catalogScope(userId, premium)
    const entry = read(userId, premium)
    if(inFlight.has(scope)) return inFlight.get(scope)
    if(!force && entry && now()-entry.savedAt < ttl) return Promise.resolve(entry)
    const request=Promise.resolve().then(fetchCatalog).then(tracks => {
      if(!Array.isArray(tracks)) throw new Error('Invalid sound catalog')
      // Do not retain a premium audio path in a free account's cache.
      const safe = tracks.map(track => !premium && track.premium ? {...track, url:null, path:null} : track)
      const next = {scope,tracks:safe,savedAt:now()}
      memory.set(scope,next)
      try { getStorage()?.setItem(key(scope), JSON.stringify(next)) } catch {}
      return next
    }).catch(error => {
      if([401,403].includes(error?.response?.status)) clear(userId,premium)
      throw error
    }).finally(() => { if(inFlight.get(scope) === request) inFlight.delete(scope) })
    inFlight.set(scope, request)
    return request
  }
  return {read, load, clear}
}
