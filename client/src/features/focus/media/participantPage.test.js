import { test } from 'node:test'
import assert from 'node:assert/strict'
import { participantPage, wantsSubscription } from './participantPage.js'

const members = Array.from({ length: 200 }, (_, index) => ({ id: index + 1, name: `Member ${index + 1}`, media_identity: `identity-${index + 1}`, joined_at: '2026-12-25T12:00:00Z', camera_published: false }))

test('pages contain at most 16 remote people, without duplicating or losing anyone', () => {
  const ids = []
  for (let page = 0; page < 13; page++) {
    const result = participantPage(members, 1, [], page)
    assert.equal(result.pages, 13)
    assert.ok(result.shown.length <= 16)
    ids.push(...result.shown.map((member) => member.id))
  }
  assert.equal(new Set(ids).size, 199)
  assert.ok(!ids.includes(1))
})

test('camera publishers come first and unrelated polls keep the same ordering', () => {
  const streams = [{ identity: 'identity-100', camera: true }, { identity: 'identity-20', camera: true }]
  const first = participantPage(members, 1, streams).shown.map((member) => member.id)
  assert.deepEqual(first.slice(0, 2), [20, 100])
  assert.deepEqual(first, participantPage([...members].reverse(), 1, streams).shown.map((member) => member.id))
})

test('leaving participants clamp the current page and empty rooms have one empty page', () => {
  assert.equal(participantPage(members.slice(0, 6), 1, [], 12).current, 0)
  assert.deepEqual(participantPage([members[0]], 1, [], 99), { current: 0, pages: 1, shown: [] })
})

test('hiding or paging video preserves audio but never subscribes to off-screen or screen-share video', () => {
  const visible = new Set(['identity-20'])
  assert.equal(wantsSubscription('camera', 'identity-20', visible), true)
  assert.equal(wantsSubscription('camera', 'identity-100', visible), false)
  assert.equal(wantsSubscription('camera', 'identity-20', new Set()), false)
  assert.equal(wantsSubscription('microphone', 'identity-100', new Set()), true)
  assert.equal(wantsSubscription('screen_share', 'identity-20', visible), false)
})

test('camera rooms can include self in the same sixteen-person pages without duplicates', () => {
  const local = { identity: 'identity-1', local: true, camera: true, video: {} }
  const first = participantPage(members, 1, [local], 0, true)
  assert.equal(first.shown[0].id, 1)
  assert.equal(first.shown[0].stream.local, true)
  const ids = []
  for (let page = 0; page < first.pages; page++) ids.push(...participantPage(members, 1, [local], page, true).shown.map((item) => item.id))
  assert.equal(ids.length, 200)
  assert.equal(new Set(ids).size, 200)
})
