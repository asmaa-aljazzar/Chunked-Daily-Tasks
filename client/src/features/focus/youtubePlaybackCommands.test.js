import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ensureYouTubePlaying, ensureYouTubePaused } from './youtubePlaybackCommands.js'

function mock(initial) {
  let state = initial
  const calls = []
  return { calls, getPlayerState: () => state, playVideo() { calls.push('play'); state = 1 }, pauseVideo() { calls.push('pause'); state = 2 } }
}

test('repeated synchronization never restarts an already playing or buffering YouTube video', () => {
  for (const state of [1, 3]) {
    const player = mock(state)
    ensureYouTubePlaying(player)
    ensureYouTubePlaying(player)
    assert.deepEqual(player.calls, [])
  }
  const player = mock(2)
  ensureYouTubePlaying(player)
  ensureYouTubePlaying(player)
  assert.deepEqual(player.calls, ['play'])
})

test('pause still applies immediately to playing or buffering guests, but not twice', () => {
  for (const state of [1, 3]) {
    const player = mock(state)
    ensureYouTubePaused(player)
    ensureYouTubePaused(player)
    assert.deepEqual(player.calls, ['pause'])
  }
  for (const state of [-1, 0, 2, 5]) {
    const player = mock(state)
    ensureYouTubePaused(player)
    assert.deepEqual(player.calls, [])
  }
})
