import test from 'node:test'
import assert from 'node:assert/strict'
import { fallingEmission, edgeParticleSchedule, largeParticleCount, flowingPhysics } from './fallingStyle.js'
test('continuous releases single marks more often while bursts retain grouped release',()=>{
  for(const motion of ['subtle','full']) {
    const stream=fallingEmission('continuous',motion)
    const burst=fallingEmission('burst',motion)
    assert.equal(stream.count,1);assert.ok(burst.count>1);assert.ok(stream.interval<burst.interval)
  }
  assert.ok(fallingEmission('continuous','full',true).interval>fallingEmission('continuous','full').interval)
})
test('illustrated flow spreads the marks evenly across the cycle and offsets each edge',()=>{
  const flow=edgeParticleSchedule('continuous','left')
  const burst=edgeParticleSchedule('burst','left')
  assert.equal(flow.length,6)
  assert.equal(flow[0].delay-flow[1].delay,2.5)
  assert.ok(Math.abs(burst[0].delay-burst[1].delay)<1)
  assert.notEqual(edgeParticleSchedule('continuous','right')[0].delay,flow[0].delay)
})

test('continuous and bursts have identical small and large emission budgets',()=>{
  for (const quiet of [false,true]) for (const motion of ['subtle','full']) {
    const stream=fallingEmission('continuous',motion,quiet)
    const burst=fallingEmission('burst',motion,quiet)
    assert.ok(Math.abs(stream.interval*burst.count-burst.interval)<1e-9)
    assert.equal(Array.from({length:burst.count},(_,i)=>largeParticleCount(stream,i+1)).reduce((a,b)=>a+b,0),largeParticleCount(burst,1))
  }
})
test('continuous uses steady gravity without a launch impulse',()=>{
  for(const type of ['small','large']) for(const quiet of [false,true]) for(const snow of [false,true]){
    const p=flowingPhysics(type,quiet,snow)
    assert.equal(p.startVelocity,0);assert.equal(p.spread,0);assert.ok(p.gravity>0)
  }
})