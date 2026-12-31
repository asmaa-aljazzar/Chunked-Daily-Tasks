import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveApiBaseUrl } from './apiBase.js'

test('local API uses the same hostname as the frontend for session cookies', () => {
  assert.equal(resolveApiBaseUrl({ development: true, hostname: 'localhost' }), 'http://localhost:8000')
  assert.equal(resolveApiBaseUrl({ development: true, hostname: '127.0.0.1' }), 'http://127.0.0.1:8000')
})

test('production stays same-origin while an explicit API URL wins', () => {
  assert.equal(resolveApiBaseUrl({ development: false, hostname: 'chunked.example' }), undefined)
  assert.equal(resolveApiBaseUrl({ development: true, hostname: 'localhost', configured: 'https://api.example' }), 'https://api.example')
})
