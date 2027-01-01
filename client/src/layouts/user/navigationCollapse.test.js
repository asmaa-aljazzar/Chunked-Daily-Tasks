import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readHorizontalCollapse, toggleHorizontalCollapse, writeHorizontalCollapse } from './navigationCollapse.js'

test('top and bottom navigation collapse independently and persist per user', () => {
  const values = new Map()
  const storage = { getItem: key => values.get(key), setItem: (key, val) => values.set(key, val) }
  const defaults = readHorizontalCollapse(storage, 7)
  assert.deepEqual(defaults, { top: false, bottom: false })
  const top = toggleHorizontalCollapse(defaults, 'top')
  assert.deepEqual(top, { top: true, bottom: false })
  const both = toggleHorizontalCollapse(top, 'bottom')
  assert.deepEqual(both, { top: true, bottom: true })
  writeHorizontalCollapse(storage, 7, both)
  assert.deepEqual(readHorizontalCollapse(storage, 7), both)
  assert.deepEqual(readHorizontalCollapse(storage, 8), defaults)
  assert.deepEqual(toggleHorizontalCollapse(both, 'top'), { top: false, bottom: true })
  assert.deepEqual(toggleHorizontalCollapse(both, 'sidebar'), both)
})

test('blocked or malformed storage falls back to visible bars', () => {
  assert.deepEqual(readHorizontalCollapse({ getItem: () => 'broken' }, 1), { top: false, bottom: false })
  assert.deepEqual(readHorizontalCollapse({ getItem: () => { throw Error('blocked') } }, 1), { top: false, bottom: false })
})
