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
test('normal desktop camera grid sizes rows to the viewport and keeps the timer sticky', () => {
  assert.match(css, /--study-picture-max: clamp\(5rem, calc\(\(100dvh - var\(--workspace-dock-height, 0px\) - 13rem\) \/ 2 - 2rem\)/)
  assert.match(css, /max-width: min\(100%, calc\(var\(--study-picture-max\) \* 32 \/ 9 \+ \.75rem\)\)/)
  assert.match(css, /aspect-ratio: 16\/9;\s*max-height: var\(--study-picture-max\)/)
  assert.match(css, /data-study-sound-sidebar=true\]\[data-camera-view="full"\] \.study-camera-layout__sidebar \{\s*position: sticky;/)
})
test('the music player is persistently mounted directly in the room sidebar instead of mirroring scroll coordinates', () => {
  const media = readFileSync(new URL('../FocusMedia.jsx', import.meta.url), 'utf8')
  assert.match(media, /const soundInSidebar = Boolean\(soundAnchor\?\.closest\('\.study-camera-layout__sound'\)\)/)
  assert.match(media, /const target = soundDocked \? soundAnchor\?\.parentElement : soundHomeRef.current/)
  assert.match(media, /if \(soundDocked\) \{ soundAnchor.style.removeProperty\('height'\); return \}/)
  assert.match(media, /soundDocked \? 'relative w-full min-w-0'/)
})
test('camera-only mode divides remaining viewport into equal rows instead of width-driven portraits', () => {
  const scene = css.slice(css.indexOf('/* Cameras only: divide'))
  assert.match(scene, /grid-template-rows: auto auto minmax\(0,1fr\) auto;/)
  assert.match(scene, /grid-auto-rows: minmax\(0,1fr\);/)
  assert.match(scene, /grid-template-columns: repeat\(2,minmax\(0,1fr\)\);/)
  assert.match(scene, /\.study-tile__picture \{\s*aspect-ratio: auto;\s*height: 100%;\s*min-height: 0;/)
  assert.match(scene, /nth-child\(3\):last-child\) > \.study-tile:last-child/)
  assert.match(scene, /nth-child\(5\):last-child\) > \.study-tile:last-child/)
  assert.match(scene, /grid-column: 1 \/ -1;\s*width: calc\(\(100% - \.75rem\) \/ 2\);/)
})
