import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {pixelCityBack,pixelCityFront,pixelMoonRows,pixelNightColors,pixelNightMoon,pixelStars,drawPixelNightCanvas} from './pixelNightScene.js'
import {buildDecorationSymbols} from './decorationSymbols.js'

test('Pixel Night has a continuous full-width skyline and a clear pixel moon',()=>{
  for(const layer of [pixelCityBack,pixelCityFront]){
    assert.ok(layer[0].x<=0)
    assert.ok(layer.at(-1).x+layer.at(-1).width>=600)
    for(const b of layer){assert.ok(b.y>130);assert.ok(b.windows.length>=1)}
  }
  assert.ok(pixelMoonRows.length>=12)
  assert.ok(pixelStars.every(star=>Math.hypot(star.x-pixelNightMoon.x,star.y-pixelNightMoon.y)>45))
  assert.notEqual(pixelNightColors.dark.front,pixelNightColors.light.front)
})
test('Pixel Night shares the pixel art with camera backgrounds and icon selection',()=>{
  const fills=[]
  const gradient=()=>({addColorStop(){}})
  const c={createLinearGradient:gradient,createRadialGradient:gradient,fillRect(...args){fills.push(args)}}
  drawPixelNightCanvas(c)
  assert.ok(fills.length>180)
  assert.ok(fills.some(([x,y,w,h])=>x===0&&y===0&&w===600&&h===330))
  const [collection]=buildDecorationSymbols({presets:[{id:42,motif:'pixel-night',name:'Pixel Night',unlocked:true}]})
  assert.deepEqual(collection.options.map(o=>o.label),['Pixel star','Pixel moon','City window'])
})
test('Pixel Night background is full height, decorative, and honors reduced motion',()=>{
  const css=readFileSync(new URL('./pixelNightArt.css',import.meta.url),'utf8')
  assert.match(css,/workspace-cover-backdrop>\.profile-cover\[data-motif="pixel-night"\]\s*\{[^}]*height:100dvh/)
  assert.match(css,/prefers-reduced-motion:reduce/)
  assert.match(css,/room-decoration-cover\[data-motif="pixel-night"\]\s*\{[^}]*height:100%/)
})
