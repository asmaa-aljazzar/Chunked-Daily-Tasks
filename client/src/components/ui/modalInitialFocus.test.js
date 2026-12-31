import test from 'node:test'
import assert from 'node:assert/strict'
import { findInitialModalField, focusInitialModalField } from './modalInitialFocus.js'

function field({ disabled = false, hidden = false, preferred = false, tabIndex = 0, visibility = 'visible' } = {}) {
  const document = { activeElement: null, defaultView: { getComputedStyle: () => ({ visibility }) } }
  const candidate = {
    ownerDocument: document, tabIndex, matches: () => disabled, closest: () => hidden ? {} : null,
    getClientRects: () => hidden ? [] : [{}], hasAttribute: () => preferred,
    focus: (options) => { document.activeElement = candidate; candidate.options = options },
  }
  return candidate
}
const dialog = (...fields) => ({ querySelectorAll: () => fields })

test('modal skips disabled, hidden and untabbable fields and focuses the first editable field', () => {
  const title = field()
  const description = field()
  const modal = dialog(field({ disabled: true }), field({ hidden: true }), field({ tabIndex: -1 }), title, description)
  assert.equal(findInitialModalField(modal), title)
  assert.equal(focusInitialModalField(modal), true)
  assert.equal(title.ownerDocument.activeElement, title)
  assert.deepEqual(title.options, { preventScroll: true })
})
test('explicit initial focus wins without selecting or clearing the existing text', () => {
  const title = field({ preferred: true })
  assert.equal(findInitialModalField(dialog(field(), title)), title)
})
test('modal with no editable visible fields retains normal dialog focus', () => {
  assert.equal(focusInitialModalField(dialog(field({ visibility: 'hidden' }))), false)
  assert.equal(focusInitialModalField(dialog()), false)
})
