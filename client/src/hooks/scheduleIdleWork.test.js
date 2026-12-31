import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scheduleIdleWork} from './scheduleIdleWork.js'
test('idle warmup waits and can be canceled before work starts', () => {
  let callback, canceledId, ran=0
  const previous=globalThis.window
  globalThis.window={requestIdleCallback:fn=>{callback=fn;return 7},cancelIdleCallback:id=>{canceledId=id}}
  try {
    const cancel=scheduleIdleWork(()=>ran++)
    assert.equal(ran,0)
    cancel();callback()
    assert.equal(canceledId,7);assert.equal(ran,0)
    scheduleIdleWork(()=>ran++);callback();assert.equal(ran,1)
  }finally{globalThis.window=previous}
})
test('fallback schedules optional work without blocking the initial render', () => {
  let callback, delay, cleared
  const previous=globalThis.window
  globalThis.window={setTimeout:(fn,ms)=>{callback=fn;delay=ms;return 5},clearTimeout:id=>{cleared=id}}
  try {
    let ran=false
    const cancel=scheduleIdleWork(()=>{ran=true})
    assert.equal(ran,false);assert.ok(delay>0)
    cancel();callback();assert.equal(cleared,5);assert.equal(ran,false)
  }finally{globalThis.window=previous}
})
