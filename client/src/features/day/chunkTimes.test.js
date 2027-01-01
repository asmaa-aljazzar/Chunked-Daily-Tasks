import test from 'node:test'
import assert from 'node:assert/strict'
import { chunkAtTime, chunkTimeErrors } from './chunkTimes.js'

const chunk = (name, startTime = '', endTime = '') => ({ name, startTime, endTime })
test('untimed chunks and adjacent time ranges are allowed', () => {
  assert.deepEqual(chunkTimeErrors([chunk('Morning', '08:00', '10:00'), chunk('Classes', '10:00', '12:00'), chunk('Evening')]), {})
})
test('overlapping and nested ranges identify both conflicting chunks', () => {
  const errors = chunkTimeErrors([chunk('Study', '08:00', '12:00'), chunk('Exercise', '09:00', '10:00')])
  assert.match(errors[0], /Exercise/)
  assert.match(errors[1], /Study/)
})
test('both times are required together and equal times are rejected', () => {
  assert.equal(Object.keys(chunkTimeErrors([chunk('A', '08:00'), chunk('B', '', '12:00'), chunk('C', '10:00', '10:00')])).length, 3)
})
test('overnight chunks conflict on either side of midnight', () => {
  assert.equal(Object.keys(chunkTimeErrors([chunk('Night', '22:00', '02:00'), chunk('Late', '23:00', '23:30')])).length, 2)
  assert.equal(Object.keys(chunkTimeErrors([chunk('Night', '22:00', '02:00'), chunk('Early', '01:00', '03:00')])).length, 2)
  assert.deepEqual(chunkTimeErrors([chunk('Night', '22:00', '02:00'), chunk('Day', '02:00', '22:00')]), {})
})

test('current and previous chunks follow times across midnight and gaps', () => {
  const night = chunk('Night', '22:00', '02:00')
  const morning = chunk('Morning', '08:00', '10:00')
  const chunks = [morning, chunk('Untimed'), night]
  assert.equal(chunkAtTime(chunks, 60).currentChunk, night)
  assert.deepEqual(chunkAtTime(chunks, 120), { currentChunk: undefined, previousChunk: night, dayOffset: -1 })
  assert.equal(chunkAtTime(chunks, 480).currentChunk, morning)
  assert.deepEqual(chunkAtTime(chunks, 600), { currentChunk: undefined, previousChunk: morning, dayOffset: 0 })
})

import { remainingChunkMinutes } from './chunkTimes.js'
test('remaining time applies only inside the chunk and handles midnight',()=>{const c={startTime:'22:00',endTime:'02:00'};assert.equal(remainingChunkMinutes(c,23*60),180);assert.equal(remainingChunkMinutes(c,60),60);assert.equal(remainingChunkMinutes(c,120),null);assert.equal(remainingChunkMinutes(c,600),null);assert.equal(remainingChunkMinutes({},600),null)})
