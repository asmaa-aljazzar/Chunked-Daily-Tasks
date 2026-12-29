import test from 'node:test'
import assert from 'node:assert/strict'
import {resolveThemePalette,builtInPalettes,workspaceThemeVariables} from './themePalettes.js'
test('a complete selected palette survives across modes',()=>{
  const dark={primary:'#a6d4ef',background:'#172639',surface:'#284051',text:'#f0f7ff',accent:'#c3abcd'}
  assert.deepEqual(resolveThemePalette({dark_colors:dark},'dark'),dark)
})
test('missing or malformed color tokens use safe theme fallbacks',()=>{
  const p=resolveThemePalette({light_colors:{primary:'#123456',text:'transparent'}},'light')
  assert.equal(p.primary,'#123456')
  assert.equal(p.text,builtInPalettes.light.text)
  assert.equal(p.surface,builtInPalettes.light.surface)
  const dark=resolveThemePalette({light_colors:{primary:'#123456',text:'invalid'}},'dark')
  assert.ok(Object.values(dark).every(value=>/^#[a-f\d]{6}$/i.test(value)))
})
test('portal palette uses the account theme, including readable primary button contrast',()=>{
  const colors={primary:'#addcee',background:'#18313d',surface:'#203945',text:'#f1faff',accent:'#ecc4b3'}
  const vars=workspaceThemeVariables(colors,'dark')
  assert.equal(vars['--theme-surface'],colors.surface)
  assert.equal(vars['--theme-text'],colors.text)
  assert.equal(vars['--theme-on-primary'],'#000')
  assert.equal(vars['--theme-scheme'],'dark')
  assert.equal(workspaceThemeVariables(builtInPalettes.light,'light')['--theme-on-primary'],'#fff')
})