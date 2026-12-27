import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyVoiceSignal, createSignalQueue } from './voiceSignaling.js'

function clock() {
  const pending = []
  return {
    pending,
    schedule(callback, delay) { const timer = { callback, delay }; pending.push(timer); return timer },
    cancel(timer) { if (timer) timer.canceled = true },
    async next() {
      const timer = pending.shift()
      assert.ok(timer, 'expected a scheduled send')
      if (!timer.canceled) timer.callback()
      await new Promise(setImmediate)
      return timer
    },
  }
}

test('a failed offer is retried before its batched ICE candidates, and a drained queue can send again', async () => {
  const timer = clock(), sent = []
  let attempts = 0
  const queue = createSignalQueue(async (payload) => {
    sent.push(structuredClone(payload))
    if (attempts++ === 0) throw new Error('temporary network failure')
  }, timer)
  queue.push({ description: { type: 'offer', sdp: 'offer' } })
  queue.push({ candidate: { candidate: 'candidate-1' } })
  queue.push({ candidate: { candidate: 'candidate-2' } })
  await timer.next()
  assert.equal(timer.pending[0].delay, 500)
  await timer.next()
  await timer.next()
  assert.deepEqual(sent.map((payload) => payload.description?.type || 'candidates'), ['offer', 'offer', 'candidates'])
  assert.equal(sent[2].candidates.length, 2)
  queue.push({ restart: true })
  await timer.next()
  assert.deepEqual(sent.at(-1), { restart: true })
  queue.close()
})

test('rate limiting respects Retry-After and closing a session cancels delivery', async () => {
  const timer = clock()
  let sent = 0
  const queue = createSignalQueue(async () => {
    sent++
    throw { response: { status: 429, headers: { 'retry-after': '12' } } }
  }, timer)
  queue.push({ description: { type: 'answer' } })
  await timer.next()
  assert.equal(timer.pending[0].delay, 12000)
  queue.close()
  await timer.next()
  queue.push({ restart: true })
  assert.equal(sent, 1)
  assert.equal(timer.pending.length, 0)
})

test('a slow signaling request does not make push block or mutate an in-flight batch', async () => {
  const timer = clock(), sent = []
  let resolveSend
  const queue = createSignalQueue((payload) => { sent.push(structuredClone(payload)); return new Promise((resolve) => { resolveSend = resolve }) }, timer)
  queue.push({ candidate: { candidate: 'one' } })
  await timer.next()
  queue.push({ candidate: { candidate: 'two' } })
  assert.deepEqual(sent[0].candidates, [{ candidate: 'one' }])
  resolveSend()
  await new Promise(setImmediate)
  await timer.next()
  assert.deepEqual(sent[1].candidates, [{ candidate: 'two' }])
  resolveSend(); queue.close()
})

test('early candidates are buffered and an unusable candidate cannot block an answer', async () => {
  const applied = [], sent = []
  const connection = {
    signalingState: 'stable', remoteDescription: null,
    async setRemoteDescription(description) { this.remoteDescription = description; this.signalingState = 'have-remote-offer' },
    async addIceCandidate(candidate) {
      if (candidate.candidate === 'unusable') throw Object.assign(new Error('unusable route'), { name: 'OperationError' })
      applied.push(candidate.candidate)
    },
    async createAnswer() { return { type: 'answer', sdp: 'answer' } },
  }
  const peer = { connection, pendingIce: [], outbox: { push: (payload) => sent.push(payload) } }
  await applyVoiceSignal(peer, { candidates: [{ candidate: 'unusable' }, { candidate: 'usable' }] })
  assert.equal(peer.pendingIce.length, 2)
  await applyVoiceSignal(peer, { description: { type: 'offer', sdp: 'a=ice-ufrag:current' } }, async (_peer, answer) => { sent.push(answer) })
  assert.deepEqual(applied, ['usable'])
  assert.equal(sent[0].type, 'answer')
})

test('duplicate offers resend an answer, duplicate answers and stale ICE are ignored', async () => {
  const sent = []
  const connection = {
    signalingState: 'stable', remoteDescription: { type: 'offer', sdp: 'a=ice-ufrag:current' },
    localDescription: { type: 'answer', toJSON: () => ({ type: 'answer', sdp: 'answer' }) },
    async setRemoteDescription() { assert.fail('duplicate descriptions must not be applied') },
    async addIceCandidate() { assert.fail('stale candidate must not be applied') },
  }
  const peer = { connection, pendingIce: [], outbox: { push: (payload) => sent.push(payload) } }
  await applyVoiceSignal(peer, { description: { type: 'offer', sdp: 'a=ice-ufrag:current' } })
  assert.equal(sent[0].description.type, 'answer')
  await applyVoiceSignal(peer, { description: { type: 'answer', sdp: 'answer' } })
  await applyVoiceSignal(peer, { candidate: { candidate: 'old route', usernameFragment: 'old' } })
})
