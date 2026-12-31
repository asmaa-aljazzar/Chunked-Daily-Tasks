export async function toggleBackgroundSound({ video, audio, ambience, muted }) {
  if (ambience) {
    if (!audio) throw new Error('Background audio unavailable')
    if (!muted) {
      audio.pause()
      return true
    }
    audio.volume = 0.45
    await audio.play()
    return false
  }

  if (!video) throw new Error('Background video unavailable')
  video.muted = !muted
  try {
    if (muted && video.paused) await video.play()
    return video.muted
  } catch (error) {
    video.muted = muted
    throw error
  }
}