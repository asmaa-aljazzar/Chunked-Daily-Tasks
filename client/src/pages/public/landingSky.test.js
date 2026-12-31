import test from 'node:test'
import assert from 'node:assert/strict'
import { skyPoseAt, blendSky, dayDuration, phaseDuration } from './landingSky.js'
test('each day has four three-second phases and the sun moves continuously between daytime phases', () => {
  assert.equal(dayDuration, 12000)
  for (const boundary of [phaseDuration, 2*phaseDuration]) {
    const before = skyPoseAt(boundary-1).sun, after = skyPoseAt(boundary+1).sun
    assert.ok(Math.abs(before.x-after.x)<1)
    assert.ok(Math.abs(before.y-after.y)<1)
    assert.ok(Math.abs(before.opacity-after.opacity)<.01)
  }
})
test('sun and moon disappear across their respective horizon reset', () => {
  assert.equal(skyPoseAt(3*phaseDuration).sun.opacity,0)
  assert.equal(skyPoseAt(dayDuration).moon.opacity,0)
  assert.equal(skyPoseAt(dayDuration).sun.opacity,0)
  assert.ok(skyPoseAt(10500).moon.opacity>.99)
  assert.deepEqual(skyPoseAt(dayDuration+2500),skyPoseAt(2500))
})
test('a manual phase change interpolates from its current position',()=>{
  const a=skyPoseAt(2500), b=skyPoseAt(10500)
  assert.deepEqual(blendSky(a,b,0),a)
  assert.deepEqual(blendSky(a,b,1),b)
  const mid=blendSky(a,b,.5)
  assert.ok(mid.sun.opacity>0 && mid.sun.opacity<1)
})

test('the laptop closes and reopens continuously at the day boundary',()=>{
  assert.ok(skyPoseAt(2500).lid>.99)
  assert.ok(skyPoseAt(10500).lid>.99)
  assert.ok(skyPoseAt(11999).lid<.06)
  assert.ok(Math.abs(skyPoseAt(11999).lid-skyPoseAt(12001).lid)<.001)
})
