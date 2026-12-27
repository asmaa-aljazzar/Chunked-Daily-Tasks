import test from 'node:test'
import assert from 'node:assert/strict'
import { isPlainLinkClick, passedFirstScreen, scrollPageToTop } from './pageScroll.js'

test('Back to top appears only after a complete viewport has scrolled away', () => {
  assert.equal(passedFirstScreen(0, 800), false)
  assert.equal(passedFirstScreen(799, 800), false)
  assert.equal(passedFirstScreen(800, 800), true)
  assert.equal(passedFirstScreen(1200, 800), true)
  assert.equal(passedFirstScreen(0, 0), false)
})
test('opening a footer link in another tab does not reset the current page', () => {
  assert.equal(isPlainLinkClick({ button: 0 }), true)
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey', 'defaultPrevented']) {
    assert.equal(isPlainLinkClick({ button: 0, [modifier]: true }), false)
  }
  assert.equal(isPlainLinkClick({ button: 1 }), false)
})
test('footer navigation resets both the persistent app canvas and document', () => {
  const calls = []
  const main = { scrollTo: (options) => calls.push(['main', options]) }
  const origin = { closest: (selector) => { assert.equal(selector, 'main'); return main } }
  scrollPageToTop(origin, 'instant', { scrollTo: (options) => calls.push(['window', options]) })
  assert.deepEqual(calls, [['main', { top: 0, behavior: 'instant' }], ['window', { top: 0, behavior: 'instant' }]])
})
test('public pages without an internal canvas can still scroll smoothly to the top', () => {
  const calls = []
  scrollPageToTop({ closest: () => null }, 'smooth', { scrollTo: (options) => calls.push(options) })
  assert.deepEqual(calls, [{ top: 0, behavior: 'smooth' }])
})
