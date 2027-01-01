import {test} from 'node:test'
import assert from 'node:assert/strict'
import { dayPalettes,dayPaletteAt,specialAppearance,specialDecoration,nextDaytimePhase } from './specialCollections.js'
test('all six palettes follow the saved timezone and day wraps at midnight',()=>{
  const day=(hour)=>dayPaletteAt(new Date('2026-12-31T'+String(hour).padStart(2,'0')+':00:00+03:00'),'Asia/Amman')
  for(const p of dayPalettes)assert.equal(day(p.start).key,p.key)
  assert.equal(day(0).key,'night');assert.equal(day(4).key,'night')
  const date=new Date('2026-12-31T17:00:00Z')
  assert.equal(dayPaletteAt(date,'Asia/Amman').key,'twilight')
  assert.equal(dayPaletteAt(date,'America/New_York').key,'afternoon')
})
test('daytime does not overwrite the base theme or saved manual mode',()=>{
  const theme={id:7,special_key:'daytime',name:'Daytime',light_colors:{primary:'#000000'},dark_colors:{primary:'#ffffff'}}
  for(const phase of dayPalettes){
    const current=specialAppearance(theme,'light',phase)
    assert.deepEqual(current.theme[current.mode+'_colors'],phase.colors)
    assert.equal(current.mode,phase.mode)
    assert.equal(specialDecoration(current).motif,phase.motif)
    assert.equal(specialDecoration(current).primary_color,phase.colors.primary)
  }
  assert.equal(theme.light_colors.primary,'#000000')
})
const rgb=x=>x.match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
const lum=x=>rgb(x).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)
test('each palette text is readable against background and card surface',()=>{
  for(const {colors} of dayPalettes)for(const bg of [colors.background,colors.surface])assert.ok(contrast(colors.text,bg)>=4.5)
})
test('ordinary themes have no bundled decoration',()=>{
  assert.equal(specialAppearance({name:'Ordinary'},'light'),null)
  assert.equal(specialDecoration(null),null)
})

test('auto preview visits all six appearances and loops without changing the saved theme',()=>{
  let current=0;const seen=[];for(let i=0;i<6;i++){seen.push(dayPalettes[current].key);current=nextDaytimePhase(current)}
  assert.deepEqual(seen,dayPalettes.map(p=>p.key));assert.equal(current,0)
})

test('Gothic and Vampire include illustrated covers and frames in both modes',()=>{
  const colors={primary:'#594366',background:'#f8f4f3',surface:'#fffefb',text:'#302835',accent:'#826D8B'}
  for(const [key,frame] of [['gothic','garland'],['vampire','orbit']]){
    const theme={id:12,special_key:key,name:key,light_colors:colors,dark_colors:colors}
    for(const mode of ['light','dark']){
      const appearance=specialAppearance(theme,mode)
      const decoration=specialDecoration(appearance)
      assert.equal(appearance.mode,mode)
      assert.equal(decoration.motif,key)
      assert.equal(decoration.frame,frame)
      assert.equal(decoration.special,true)
    }
  }
})

test('every daytime phase has a readable light and dark variant and preserves its motif',()=>{const theme={id:7,special_key:'daytime'};for(const phase of dayPalettes)for(const mode of ['light','dark']){const a=specialAppearance(theme,'light',phase,mode);assert.equal(a.mode,mode);assert.equal(a.motif,phase.motif);const c=a.theme[mode+'_colors'];for(const bg of [c.background,c.surface]){assert.ok(contrast(c.text,bg)>=4.5);assert.ok(contrast(c.primary,bg)>=4.5)}}})
