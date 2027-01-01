import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizeRoomCode, isCompleteRoomCode, ROOM_LOOKUP_DELAY } from './roomCodeLookup.js'

test('complete room codes are six ASCII letters, normalized without truncation', () => {
  assert.equal(normalizeRoomCode(' abCdEf  '), 'ABCDEF')
  assert.equal(isCompleteRoomCode(normalizeRoomCode('abCDef')), true)
  for (const invalid of ['ABCDE', 'ABCDEFG', 'ABC1EF', 'ABC DEF', '', 'https://example.com/ABCDEF']) {
    assert.equal(isCompleteRoomCode(normalizeRoomCode(invalid)), false)
  }
  assert.ok(ROOM_LOOKUP_DELAY >= 200 && ROOM_LOOKUP_DELAY <= 500)
})

test('lookup waits for an exact room code, cancels edited/mode-changed requests and shows retry only on failure', () => {
  const source = readFileSync(new URL('./StudyTogether.jsx', import.meta.url), 'utf8')
  assert.match(source, /mode !== 'join' \|\| !isCompleteRoomCode\(invite\) \|\| checkedCode.current === invite/)
  assert.match(source, /setTimeout\(\(\) => checkRoom\(invite\), ROOM_LOOKUP_DELAY\)/)
  assert.match(source, /return \(\) => clearTimeout\(timer\)/)
  assert.match(source, /function resetLookup\(\) \{\s*activeRequest.current\?\.abort\(\)/)
  assert.match(source, /function changeInvite[\s\S]*resetLookup\(\)\s*setInvite\(normalized\)/)
  assert.match(source, /if \(request.signal.aborted\) return\s*checkedCode.current = data.join_code/)
  assert.match(source, /error && isCompleteRoomCode\(invite\)/)
  assert.match(source, /checkRoom\(room.invite\)/)
  assert.doesNotMatch(source, /uiT\("Check room"\)/)
})
