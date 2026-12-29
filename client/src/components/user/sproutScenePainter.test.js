import test from 'node:test'
import assert from 'node:assert/strict'
import {createSproutScenePainter,resolveSproutPose} from './sproutScenePainter.js'

test('native pose uses the exact simultaneous body, mouth and eye transforms',()=>{
  const body={x:81,y:87,angle:.12},mouth={x:88,y:101,angle:.12}
  const eyes=[{x:101,y:90,angle:.12},{x:59,y:85,angle:.12}]
  const pose=resolveSproutPose({body,mouth,eyes},160)
  assert.equal(pose.body,body)
  assert.equal(pose.mouth,mouth)
  assert.deepEqual([pose.face.x,pose.face.y],[80,87.5])
  assert.equal(pose.face.angle,Math.atan2(5,42))
  assert.equal(pose.rightEye,eyes[0])
})

test('all three wearables use the current native frame and fixed dimensions during 180 poses',()=>{
  const oldDoc=globalThis.document,oldStyle=globalThis.getComputedStyle
  const calls=[],assets={hat:{name:'hat'},face:{name:'face'},outfit:{name:'outfit'}}
  function context(capture=false){return {clearRect(){},drawImage(image,...args){if(capture&&Object.values(assets).includes(image))calls.push([image.name,...args])},save(){},restore(){},translate(x,y){if(capture)calls.push(['translate',x,y])},rotate(a){if(capture)calls.push(['rotate',a])},scale(x,y){if(capture)calls.push(['scale',x,y])},fillRect(){}}}
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context()})}
  globalThis.getComputedStyle=()=>({getPropertyValue:()=> '#dcaa77'})
  try {
    const raw={width:160,height:160},display={getContext:()=>context(true)}
    const render=createSproutScenePainter(display,raw,()=>assets,()=> 'idle')
    for(let frame=0;frame<180;frame++){
      const x=80+3*Math.sin(frame*.16),y=85+3*Math.cos(frame*.2),angle=.04*Math.cos(frame*.18)
      const body={x,y,angle},mouth={x:x+4,y:y+15,angle}
      const faceX=x+4*Math.sin(frame*.3),eyes=[{x:faceX-22,y:y-1,angle},{x:faceX+22,y:y+1,angle}]
      const start=calls.length;render(1/45,false,{body,mouth,eyes})
      const frameCalls=calls.slice(start)
      const draws=frameCalls.filter(c=>['hat','face','outfit'].includes(c[0]))
      assert.equal(draws.length,3)
      assert.ok(draws.every(c=>c[3]===160&&c[4]===160))
      // Both body-mounted garments use the *current* body origin; the glasses
      // use the current eye midpoint. A smoothed, one-frame-late tracker fails.
      const translations=frameCalls.filter(c=>c[0]==='translate');assert.deepEqual(translations[1],['translate',x,y]);assert.deepEqual(translations[3],['translate',x,y])
      assert.ok(Math.abs(translations[2][1]-faceX)<1e-6&&Math.abs(translations[2][2]-y)<1e-6)
      assert.ok(frameCalls.filter(c=>c[0]==='scale').every(c=>c[1]===.92&&c[2]===.92))
    }
  } finally {globalThis.document=oldDoc;globalThis.getComputedStyle=oldStyle}
})
