import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { toggleBackgroundSound } from './backgroundSound.js'

test('background ambience toggles independently of the music player and is muted until playback succeeds', async () => {
  let plays = 0, pauses = 0
  const audio = { volume: 0, play: async () => { plays++ }, pause: () => { pauses++ } }
  assert.equal(await toggleBackgroundSound({ audio, ambience: 'fireplace', muted: true }), false)
  assert.equal(audio.volume, 0.45)
  assert.equal(plays, 1)
  assert.equal(await toggleBackgroundSound({ audio, ambience: 'fireplace', muted: false }), true)
  assert.equal(pauses, 1)
  await assert.rejects(toggleBackgroundSound({ audio: { play: async () => { throw new Error('blocked') } }, ambience: 'fireplace', muted: true }), /blocked/)
})

test('video background restores its mute state if unmuting cannot play', async () => {
  const video = { muted: true, paused: true, play: async () => { throw new Error('blocked') } }
  await assert.rejects(toggleBackgroundSound({ video, muted: true }), /blocked/)
  assert.equal(video.muted, true)
  video.play = async () => { video.paused = false }
  assert.equal(await toggleBackgroundSound({ video, muted: true }), false)
  assert.equal(await toggleBackgroundSound({ video, muted: false }), true)
})

test('background sound control is stacked above the decorated timer surface and accepts clicks', () => {
  const css = readFileSync(new URL('../../pages/user/focusRoom.css', import.meta.url), 'utf8')
  const control = css.match(/\.focus-media__video-control\s*\{([^}]+)\}/)?.[1]
  const timer = css.match(/\.focus-room__desk:has\(>\.room-decoration-overlay\)\s+\.focus-room__stage-timer\s*\{([^}]+)\}/)?.[1]
  assert.ok(control && timer)
  assert.match(control, /pointer-events:\s*auto/)
  assert.ok(Number(control.match(/z-index:\s*(\d+)/)[1]) > Number(timer.match(/z-index:\s*(\d+)/)[1]))
})