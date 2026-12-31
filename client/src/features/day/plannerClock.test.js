import test from 'node:test'
import assert from 'node:assert/strict'
import {plannerClock,localDateKey} from './dayData.js'
import {remainingChunkSeconds,upcomingRoomChunk} from '../focus/roomChunk.js'
test('saved time zone decides the day and chunk, not the device clock',()=>{
  const instant=new Date('2026-12-28T22:05:30Z')
  assert.deepEqual(plannerClock(instant,'Asia/Amman'),{today:'2026-12-29',minute:65,second:30})
  assert.equal(localDateKey(instant,'America/New_York'),'2026-12-28')
  const chunk={id:1,startTime:'01:00',endTime:'02:00'}
  assert.equal(remainingChunkSeconds(chunk,instant,'Asia/Amman'),3270)
  assert.equal(remainingChunkSeconds(chunk,instant,'America/New_York'),0)
  assert.equal(upcomingRoomChunk([{id:2,startTime:'03:00',endTime:'04:00'}],instant,'Asia/Amman')?.id,2)
})