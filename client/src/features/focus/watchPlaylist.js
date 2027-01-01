/** Resolve a playlist position using public metadata pages, never media bytes.
 * The position is the original YouTube position, including unavailable entries.
 */
export async function resolveWatchPlaylist(loadPage, position, {maxPages=101}={}) {
  const seen = new Set()
  let token = null
  let total = 0
  const entries = []
  for (let page = 0; page < maxPages; page++) {
    const marker = token || ''
    if (seen.has(marker)) break
    seen.add(marker)
    const response = await loadPage(token)
    total = Number(response.total) || 0
    const batch = Array.isArray(response.entries) ? response.entries : []
    entries.push(...batch)
    const item = batch.find(entry=>entry.position===position)
    if(item || position>=total || batch.some(entry=>entry.position>position) || !response.next_page_token) return {item:item||null,total,entries}
    token=response.next_page_token
  }
  return {item:null,total,entries}
}
