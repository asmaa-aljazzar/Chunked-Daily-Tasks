export function displayedCamera(previewTrack, liveCamera) {
  return { track: previewTrack || liveCamera || null, borrowed: Boolean(liveCamera && !previewTrack) }
}

// Only a private preview belongs to the settings dialog. A borrowed
// broadcast track is never assigned to this ownership ref.
export function releasePreview(owned) {
  const track = owned.current
  owned.current = null
  track?.stop()
}

export function takePreview(owned, enabled) {
  if (!enabled) { releasePreview(owned); return null }
  const track = owned.current
  owned.current = null
  return track
}