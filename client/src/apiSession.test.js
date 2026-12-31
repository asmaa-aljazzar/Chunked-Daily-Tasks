import test from 'node:test'
import assert from 'node:assert/strict'
import { createSessionRequests } from './apiSession.js'

const rejectStatus = status => Object.assign(new Error(String(status)), { response: { status } })

test('logout retries exactly once after a missing CSRF token', async () => {
  const calls = []
  const api = { get: async path => { calls.push(path) }, post: async path => { calls.push(path); if (calls.length === 1) throw rejectStatus(419) } }
  await createSessionRequests(api).logoutSession()
  assert.deepEqual(calls, ['/logout', '/sanctum/csrf-cookie', '/logout'])
})
test('already expired logout succeeds, without hiding other failures', async () => {
  const create = status => createSessionRequests({ post: async () => { throw rejectStatus(status) } })
  await create(401).logoutSession()
  await assert.rejects(create(500).logoutSession(), /500/)
})
test('a failed retry is propagated and CSRF helper returns the response', async () => {
  const calls = []
  const api = { get: async path => { calls.push(path); return 'cookie' }, post: async path => { calls.push(path); throw rejectStatus(419) } }
  const session = createSessionRequests(api)
  assert.equal(await session.ensureCsrfCookie(), 'cookie')
  await assert.rejects(session.logoutSession(), /419/)
  assert.equal(calls.filter(path => path === '/logout').length, 2)
})
