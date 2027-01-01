import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

test('horizontal hide/reopen restores focus without calling a boolean', async () => {
  const source = await readFile(new URL('./UserLayout.jsx', import.meta.url), 'utf8')
  const body = source.match(/useEffect\(\(\) => \{\s+if \(!restoreHorizontalFocus\.current\) return([\s\S]*?)\}, \[horizontalCollapsed\]\)/)?.[1]
  assert.ok(body)
  for (const horizontalCollapsed of [true, false]) {
    const focused = []
    const restoreHorizontalFocus = { current: true }
    const run = new Function('restoreHorizontalFocus', 'horizontalCollapsed', 'horizontalOpenButton', 'horizontalCloseButton', body)
    run(restoreHorizontalFocus, horizontalCollapsed, { current: { focus: () => focused.push('open') } }, { current: { focus: () => focused.push('close') } })
    assert.deepEqual(focused, [horizontalCollapsed ? 'open' : 'close'])
    assert.equal(restoreHorizontalFocus.current, false)
  }
})
