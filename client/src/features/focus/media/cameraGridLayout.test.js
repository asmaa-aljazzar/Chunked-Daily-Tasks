import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const css = readFileSync(new URL('./studyMedia.css', import.meta.url), 'utf8')
test('three camera tiles use two columns rather than three full-width rows', () => {
  assert.match(css, /:not\(\.focus-room--watch\) \.study-cameras__grid:has\(> \.study-tile:nth-child\(3\):last-child\)\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
  assert.match(css, /\.study-watch-cameras--side \.study-cameras__grid \{\s*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
  assert.match(css, /\.study-watch-cameras--side \.study-cameras__grid:has\(>\.study-tile:last-child:nth-child\(-n\+2\)\) \{grid-template-columns:minmax\(0,1fr\)/)
  assert.match(css, /:not\(\.focus-room--watch\) \.study-cameras__grid:has\(>\.study-tile:last-child:nth-child\(n\+3\):nth-child\(-n\+6\)\) \{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
  assert.doesNotMatch(css, /nth-child\(-n\+3\)\) \{grid-template-columns:minmax\(0,1fr\)/)
})