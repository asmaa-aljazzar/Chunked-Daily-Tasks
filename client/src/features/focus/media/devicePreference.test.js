import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraDeviceId, cleanDeviceId } from './devicePreference.js'

test('camera preferences resolve LiveKit async IDs before being cloned or reused', async () => {
  const camera = await cameraDeviceId({ getDeviceId: async () => 'camera-1' })
  assert.deepEqual(structuredClone({ camera, effect: 'blur' }), { camera: 'camera-1', effect: 'blur' })
})
test('legacy Promise values are never passed to device constraints', async () => {
  assert.equal(cleanDeviceId(Promise.resolve('camera-1')), '')
  assert.equal(cleanDeviceId('[object Promise]'), '')
  assert.equal(await cameraDeviceId(null, Promise.resolve('camera-2')), 'camera-2')
})
test('missing and rejected device lookups fall back to a safe saved choice', async () => {
  assert.equal(await cameraDeviceId({ getDeviceId: async () => undefined }, 'camera-3'), 'camera-3')
  assert.equal(await cameraDeviceId({ getDeviceId: async () => { throw new Error('removed') } }, '[object Promise]'), '')
})
