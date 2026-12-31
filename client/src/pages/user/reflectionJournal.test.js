import test from 'node:test'
import assert from 'node:assert/strict'
import { containsContent, draft, errorMessage, formatDate, paperStyle, spreadLabel } from './reflectionJournal.js'

test('blank reflection drafts retain privacy settings and unique identity', () => {
  const first = draft('ask', '2026-12-31')
  const second = draft('new', '2026-12-31')
  assert.equal(first.ai_allowed, false)
  assert.equal(second.ai_allowed, true)
  assert.notEqual(first.draft_key, second.draft_key)
  assert.equal(containsContent(first), false)
  assert.equal(containsContent({ ...first, title: 'New reflection' }), true)
  assert.equal(containsContent({ ...first, content: [{ type: 'image', src: 'data:image/png;base64,c29tZQ==' }] }), true)
})

test('journal page styles and spread labels preserve rendering state', () => {
  assert.deepEqual(paperStyle({ ink: 'theme', font_size: null }), { '--journal-ink': undefined, '--journal-size': undefined })
  assert.deepEqual(paperStyle({ ink: '#123456', font_size: 20 }), { '--journal-ink': '#123456', '--journal-size': '20px' })
  assert.equal(spreadLabel({ position: 2, total: 5 }), 'Pages 1–2 / 5')
  assert.equal(spreadLabel({ position: 5, total: 5 }), 'Page 5 / 5')
})

test('reflection dates use selected app locale and keep the same UTC day', () => {
  assert.equal(formatDate('2026-12-31', 'en'), 'December 31, 2026')
  assert.equal(formatDate('2026-12-31', 'ar'), new Intl.DateTimeFormat('ar-JO-u-ca-gregory', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-12-31')))
  assert.equal(formatDate(null, 'ar'), '')
})

test('journal API errors prioritize the field-level message', () => {
  assert.equal(errorMessage({ response: { data: { errors: { title: ['Title required'] }, message: 'Invalid page' } } }, 'Failed'), 'Title required')
  assert.equal(errorMessage({}, 'Failed'), 'Failed')
})
