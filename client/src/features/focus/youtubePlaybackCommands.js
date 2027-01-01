// Keep the native YouTube interface and avoid redundant state changes during
// shared-room reconciliation. Buffering already represents requested playback.
export function ensureYouTubePlaying(player) {
  const state = player.getPlayerState()
  if (state !== 1 && state !== 3) player.playVideo()
}

export function ensureYouTubePaused(player) {
  const state = player.getPlayerState()
  if (state === 1 || state === 3) player.pauseVideo()
}
