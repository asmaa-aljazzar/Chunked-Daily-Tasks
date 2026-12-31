import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import path from 'node:path'
import { devPlan, runTask } from './chunked.mjs'

test('normal development works without optional media and strict media mode reports missing setup', () => {
  const options = { exists: () => false, mediaEnabled: false }
  assert.deepEqual(devPlan('/project', options).map((task) => task.name), ['Laravel API', 'React / Vite', 'Laravel queue worker'])
  assert.throws(() => devPlan('/project', { ...options, media: 'required' }), /setup:media/)
})

test('prepared camera services join the same development plan; explicit basic mode leaves them out', () => {
  const options = { exists: () => true, mediaEnabled: true }
  const root = path.resolve('a project with spaces')
  const all = devPlan(root, options)
  assert.equal(all.length, 5)
  assert.deepEqual(all.find((task) => task.name === 'Local media server').args, ['--config', path.join(root, '.local', 'study-media', 'livekit.yaml')])
  assert.equal(devPlan(root, { ...options, media: 'off' }).length, 3)
  assert.equal(devPlan(root, { ...options, mediaEnabled: false }).length, 3)
})

test('one missing camera dependency prevents a partially configured media launch', () => {
  const tasks = devPlan('/project', { mediaEnabled: true, exists: (filename) => !filename.endsWith('JWT.php') })
  assert.ok(!tasks.some((task) => task.name === 'Local media server'))
  assert.ok(!tasks.some((task) => task.name === 'Media policy worker'))
})

test('task failures stop a command sequence instead of reporting a successful build', async () => {
  const task = { name: 'Example build', command: 'example', args: ['argument with spaces'], cwd: '/project' }
  const spawnProcess = (command, args, options) => {
    assert.equal(command, 'example'); assert.deepEqual(args, ['argument with spaces'])
    assert.equal(options.windowsHide, true); assert.equal(options.cwd, '/project')
    const child = new EventEmitter()
    queueMicrotask(() => child.emit('exit', 9, null))
    return child
  }
  await assert.rejects(runTask(task, { spawnProcess }), /Example build failed \(9\)/)
})
