import test from 'node:test'
import assert from 'node:assert/strict'
import { roomInviteToken, roomInviteFromHash, roomInviteFromPath, roomInvitePath, roomAuthPath, roomShareUrl } from './roomInvite.js'

const token = 'Ab9'.repeat(13) + 'x'

test('share URL contains the original case-sensitive bearer token, never the manual room code', () => {
  assert.equal(roomShareUrl('https://chunked.example', token), `https://chunked.example/focus-room/${token}`)
  assert.equal(roomInviteFromPath(`/focus-room/${token}`), token)
  assert.equal(roomInviteFromPath(`/focus-room/${token}/`), token)
  assert.equal(roomShareUrl('https://chunked.example', 'ABCDEF'), '')
})

test('registration and verification carry only a valid explicit token, with independent beta token', () => {
  assert.equal(roomAuthPath('/login', token), `/login#room=${token}`)
  assert.equal(roomInviteFromHash(`#beta=${'a'.repeat(64)}&room=${token}`), token)
  assert.equal(roomInvitePath(roomInviteFromHash(`#room=${token}`)), `/focus-room/${token}`)
  assert.equal(roomAuthPath('/beta-access', null), '/beta-access')
  assert.equal(roomInviteFromHash(''), null)
  assert.equal(roomInviteFromPath('/day'), null)
})

test('unsafe redirect targets, malformed tokens, codes and extra path components are ignored', () => {
  for (const bad of ['https://other.example', '//other.example', 'ABCDEF', token+'/', 'a'.repeat(41), 'a'.repeat(39), token+'\n', '/focus-room/'+token]) {
    assert.equal(roomInviteToken(bad), null)
    assert.equal(roomInviteFromHash('#room='+encodeURIComponent(bad)), null)
    assert.equal(roomInvitePath(bad), null)
    assert.equal(roomAuthPath('/login', bad), '/login')
  }
  assert.equal(roomInviteFromPath('//other.example/focus-room/'+token), null)
  assert.equal(roomInviteFromPath('/focus-room/'+token+'/other'), null)
})

test('configured public hostname is used from legacy IP visits and invalid configuration falls back', () => {
  assert.equal(roomShareUrl('https://192.0.2.1', token, 'https://chunked.example'), `https://chunked.example/focus-room/${token}`)
  assert.equal(roomShareUrl('https://192.0.2.1', token, 'javascript:alert(1)'), `https://192.0.2.1/focus-room/${token}`)
  assert.equal(roomShareUrl('https://192.0.2.1', 'ABCDEF', 'https://chunked.example'), '')
})
