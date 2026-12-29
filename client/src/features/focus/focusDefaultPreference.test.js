import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeFocusMinutes,applyFocusDefault} from './timerMath.js'
const idle={settings:{focus:25,short:5},timer:{mode:'focus',endsAt:null,duration:1500000,remaining:1500000},defaultFocusMinutes:25}
test('new preferred focus duration applies to an unused timer',()=>{
  const room=applyFocusDefault(idle,45)
  assert.equal(room.settings.focus,45)
  assert.equal(room.timer.duration,2700000)
  assert.equal(room.timer.remaining,2700000)
})
test('running and paused timers preserve their current duration and progress',()=>{
  for(const timer of [{...idle.timer,endsAt:5000},{...idle.timer,remaining:5000}]){
    const room=applyFocusDefault({...idle,timer},40)
    assert.equal(room.settings.focus,40)
    assert.deepEqual(room.timer,timer)
  }
})
test('invalid or missing preference falls back to twenty-five',()=>{
  assert.equal(normalizeFocusMinutes(500),25)
  assert.equal(normalizeFocusMinutes(null),25)
})