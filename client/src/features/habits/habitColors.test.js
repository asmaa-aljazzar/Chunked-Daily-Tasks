import test from 'node:test'
import assert from 'node:assert/strict'
import { habitColors } from './habitTracking.js'
test('dark habits become bright while light colors remain unchanged', () => {
  const green = habitColors('#547f69')
  assert.match(green['--habit-color'], /^light-dark\(#547f69, hsl\(149 /)
  assert.match(green['--habit-ink'], /76%\)/)
  assert.match(green['--habit-on-color'], /#101c16\)$/)
  assert.notEqual(habitColors('#765b99')['--habit-color'], green['--habit-color'])
})
test('neutral habits remain neutral and invalid or unset colors use the theme fallback', () => {
  assert.match(habitColors('#777777')['--habit-color'], /0 0% 76%/)
  assert.equal(habitColors(null)['--habit-color'], 'var(--primary)')
  assert.equal(habitColors('invalid')['--habit-color'], 'var(--primary)')
})
