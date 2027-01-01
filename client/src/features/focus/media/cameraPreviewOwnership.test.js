import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { displayedCamera, releasePreview, takePreview } from './cameraPreviewOwnership.js'
const mock = () => ({ stops: 0, stop() { this.stops++ } })
test('opening and closing current live camera settings never owns or stops the published track', () => {
  const live = mock(), owned = { current: null }
  assert.deepEqual(displayedCamera(owned.current, live), { track: live, borrowed: true })
  assert.equal(takePreview(owned, true), null)
  releasePreview(owned)
  assert.equal(live.stops, 0)
})
test('a private new preview is displayed and transferred only on confirmation', () => {
  const live = mock(), preview = mock(), owned = { current: preview }
  assert.deepEqual(displayedCamera(preview, live), { track: preview, borrowed: false })
  assert.equal(takePreview(owned, true), preview)
  releasePreview(owned)
  assert.equal(preview.stops, 0)
  assert.equal(live.stops, 0)
  owned.current = preview
  assert.equal(takePreview(owned, false), null)
  assert.equal(preview.stops, 1)
  assert.equal(live.stops, 0)
})
test('room settings read live statuses, do not mute on opening, and keep microphone quick action local', () => {
  const shared = readFileSync(new URL('../SharedFocusRoom.jsx', import.meta.url), 'utf8')
  const preview = readFileSync(new URL('./CameraPreview.jsx', import.meta.url), 'utf8')
  const grid = readFileSync(new URL('./CameraGrid.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('./studyMedia.css', import.meta.url), 'utf8')
  assert.match(shared, /liveCamera=\{media.localVideo\} liveMicrophoneOn=\{Boolean\(room && media.voiceJoined && !media.muted\)\}/)
  assert.doesNotMatch(shared, /await media\.muteMicrophone\(\); setPreviewPolicy/)
  assert.match(preview, /if \(liveRoom\) \{ await onToggleLiveMicrophone\?\.\(\); return \}/)
  assert.match(preview, /const approved = takePreview\(owned, withCamera\)/)
  assert.match(preview, /if \(liveCamera\) await onStopLiveCamera\?\.\(\)\s+if \(!alive.current\) return/)
  assert.match(grid, /self && onToggleMicrophone \? <button type="button"/)
  assert.match(css, /\.study-tile__mic-toggle:hover:not\(:disabled\)/)
  assert.doesNotMatch(grid, /study-tile__self-mic/)
})