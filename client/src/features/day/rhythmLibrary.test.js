import test from 'node:test'
import assert from 'node:assert/strict'
import { matchingRhythms, needsRhythmSetup } from './rhythmLibrary.js'

const items=[{id:2,name:'Deep work',chunks:[{name:'Design'}]},{id:1,name:'Prayer periods',type:'prayer',chunks:[{name:'Fajr'}]}]
const t=name=>({ 'Prayer periods':'Prayer routine', Fajr:'Dawn' })[name]??name
test('rhythm filters search stored and localized rhythm and chunk names',()=>{
  assert.deepEqual(matchingRhythms(items,'  DAWN  ',t).map(i=>i.id),[1])
  assert.deepEqual(matchingRhythms(items,'prayer routine',t).map(i=>i.id),[1])
  assert.deepEqual(matchingRhythms(items,'design',t).map(i=>i.id),[2])
  assert.equal(matchingRhythms(items,'unknown',t).length,0)
})
test('active saved rhythm sorts first without mutating input',()=>{
  assert.deepEqual(matchingRhythms(items,'',t,1).map(i=>i.id),[1,2])
  assert.deepEqual(items.map(i=>i.id),[2,1])
  assert.deepEqual(matchingRhythms(items,'design',t,1).map(i=>i.id),[2])
})

test('first-time rhythm setup is visible only after a successful empty rhythm load', () => {
  assert.equal(needsRhythmSetup({ ready: false, rhythm: null }), false)
  assert.equal(needsRhythmSetup({ ready: true, rhythm: null, error: 'failed' }), false)
  assert.equal(needsRhythmSetup({ ready: true, rhythm: null }), true)
  assert.equal(needsRhythmSetup({ ready: true, rhythm: { id: 2, chunks: [] } }), false)
})
