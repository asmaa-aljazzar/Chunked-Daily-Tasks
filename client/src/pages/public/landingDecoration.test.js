import test from 'node:test'
import assert from 'node:assert/strict'
import { LANDING_MOTIFS, normalizeLandingDecoration, landingScreenPaletteVariables, landingScreenMode } from './landingDecoration.js'

test('public landing illustration is empty without a valid selected motif',()=>{
  assert.equal(normalizeLandingDecoration(null),null)
  assert.equal(normalizeLandingDecoration({motif:'unknown'}),null)
  assert.equal(normalizeLandingDecoration({motif:'url(https://example.test)'}),null)
})
test('all supported event motifs preserve only safe illustration data',()=>{
  for(const motif of LANDING_MOTIFS) assert.deepEqual(normalizeLandingDecoration({motif,primary_color:'#99aabb',secondary_color:'#D4b875',user_id:5,theme_id:9}),{motif,primary_color:'#99aabb',secondary_color:'#D4b875'})
  assert.deepEqual(normalizeLandingDecoration({motif:'snow',primary_color:'url(#oops)',secondary_color:123}),{motif:'snow',primary_color:'#d5b37b',secondary_color:'#f8e8c4'})
})

test('laptop uses only safe color variables for each matching public theme mode',()=>{
  const light={primary:'#416ea2',background:'#eff5fc',surface:'#fafcff',text:'#192d43',accent:'#bca8e3'}
  const dark={primary:'#96c7f9',background:'#17283a',surface:'#243750',text:'#eff6ff',accent:'#e2c6f8'}
  const vars=landingScreenPaletteVariables({light:{...light,user_id:12},dark})
  assert.equal(Object.keys(vars).length,10)
  assert.equal(vars['--desk-light-primary'],light.primary)
  assert.equal(vars['--desk-dark-background'],dark.background)
  assert.deepEqual(landingScreenPaletteVariables(null),{})
  assert.deepEqual(landingScreenPaletteVariables({dark:{...dark,text:'url(#no)'}}),{})
  assert.equal(landingScreenPaletteVariables({light,dark:{...dark,text:'bad'}})['--desk-light-primary'],light.primary)
  assert.equal(landingScreenPaletteVariables({light,dark:{...dark,text:'bad'}})['--desk-dark-primary'],undefined)
})

test('laptop follows the illustrated day and returns to light after night',()=>{
  assert.deepEqual(['morning','afternoon','evening','night','morning'].map(landingScreenMode),['light','light','dark','dark','light'])
})
