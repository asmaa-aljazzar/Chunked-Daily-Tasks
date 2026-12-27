import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createVoiceActivity } from './voiceActivity.js'

function setup() {
  let tick, time = 1000, loud = false, closed = 0, disconnected = 0, destinationConnections = 0
  class AudioContext {
    state = 'running'
    destination = {}
    resume() { return Promise.resolve() }
    close() { closed++; return Promise.resolve() }
    createMediaStreamSource() { return { connect: (target) => { if (target === this.destination) destinationConnections++ }, disconnect: () => { disconnected++ } } }
    createAnalyser() { return { fftSize: 512, getByteTimeDomainData: (data) => data.fill(loud ? 150 : 128), disconnect: () => { disconnected++ } } }
  }
  const meters = createVoiceActivity({ AudioContextCtor: AudioContext, now: () => time, schedule: (callback) => { tick = callback; return 1 }, cancel: () => { tick = null } })
  const stream = { getAudioTracks: () => [{ stop: () => assert.fail('the meter must not stop the voice-owned track') }] }
  return { meters, stream, frame: (volume, advance = 90) => { loud = volume; time += advance; tick?.() }, state: () => ({ closed, disconnected, destinationConnections, ticking: Boolean(tick) }) }
}

test('speech-level activity lights the mic, holds briefly, and clears after silence', () => {
  const { meters, stream, frame } = setup()
  const activity = []
  const stop = meters.observe(stream, (speaking) => activity.push(speaking))
  frame(false)
  assert.deepEqual(activity, [])
  frame(true)
  assert.deepEqual(activity, [true])
  frame(false, 100)
  assert.deepEqual(activity, [true])
  frame(false, 300)
  assert.deepEqual(activity, [true, false])
  stop(); meters.close()
})

test('closing meters releases the analyser without playing or stopping the microphone', () => {
  const { meters, stream, frame, state } = setup()
  const activity = []
  meters.resume()
  meters.observe(stream, (speaking) => activity.push(speaking))
  frame(true)
  meters.close()
  assert.equal(activity.at(-1), false)
  assert.deepEqual(state(), { closed: 1, disconnected: 2, destinationConnections: 0, ticking: false })
})
