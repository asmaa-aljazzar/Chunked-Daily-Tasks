import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeSproutStyle,effectiveSproutStyle} from './sproutStyle.js'
test('reject unknown styles and preserve slots',()=>{
  assert.deepEqual(normalizeSproutStyle({hat:'beret',face:'invalid',outfit:'scarf'}),{hat:'beret',face:'none',outfit:'scarf',seasonal:true})
  assert.equal(effectiveSproutStyle({hat:'crown'},true).hat,'party')
  assert.equal(effectiveSproutStyle({hat:'crown'},false).hat,'crown')
  assert.deepEqual(effectiveSproutStyle({},false,'snow'),{hat:'beanie',face:'none',outfit:'scarf',seasonal:true})
  assert.equal(effectiveSproutStyle({hat:'none',seasonal:false},true,'balloons').hat,'none')
  assert.deepEqual(effectiveSproutStyle({hat:'crown'},false,'leaves'),{hat:'none',face:'none',outfit:'autumn_scarf',seasonal:true})
})

test('New Year sparkler is seasonal, not a birthday or paid wardrobe item',()=>{
  assert.equal(effectiveSproutStyle({},false,'fireworks').handheld,'sparkler')
  assert.equal(effectiveSproutStyle({},true,'balloons').handheld,undefined)
  assert.equal(effectiveSproutStyle({seasonal:false},false,'fireworks').handheld,undefined)
  assert.equal(effectiveSproutStyle({},false,'snow').handheld,undefined)
  assert.equal(normalizeSproutStyle({handheld:'sparkler'}).handheld,undefined)
})
