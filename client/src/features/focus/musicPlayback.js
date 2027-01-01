// Playback and panel visibility are session actions, never saved preferences.
export function savedMediaSelection(selection) {
  if (!selection?.sound) return selection
  const { autoplay: _autoplay, ...sound } = selection.sound
  return { ...selection, sound }
}

export function musicSourceKey(media) {
  if (!media || media.type === 'silent') return null
  if (media.id != null) return 'id:' + media.id
  if (media.url) return 'url:' + media.url
  if (media.file) return 'file:' + media.file.name + ':' + media.file.lastModified
  return null
}

export function matchingMusicRequest(request, media) {
  return request?.source && request.source === musicSourceKey(media) ? request.id : null
}

/** Keep an optional phone background independent of the desktop selection. */
export function focusBackgroundForViewport(selection, mobile) {
  return (mobile && selection?.mobileBackground) || selection?.background
}
export function focusBackgroundChange(selection, mobile, media) {
  return { [mobile && selection?.mobileBackground ? 'mobileBackground' : 'background']: media }
}
