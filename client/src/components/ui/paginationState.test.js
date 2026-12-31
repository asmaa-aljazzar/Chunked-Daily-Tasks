import test from 'node:test'
import assert from 'node:assert/strict'
import { paginationState } from './paginationState.js'

test('pagination disables the appropriate control at both ends', () => {
  assert.deepEqual(paginationState(1, 3), { current: 1, lastPage: 3, previous: null, next: 2 })
  assert.deepEqual(paginationState(3, 3), { current: 3, lastPage: 3, previous: 2, next: null })
})

test('pagination handles empty data, removed final pages and disabled controls', () => {
  assert.deepEqual(paginationState(1, 0), { current: 1, lastPage: 1, previous: null, next: null })
  assert.deepEqual(paginationState(5, 2), { current: 2, lastPage: 2, previous: 1, next: null })
  assert.deepEqual(paginationState(2, 3, true), { current: 2, lastPage: 3, previous: null, next: null })
})
